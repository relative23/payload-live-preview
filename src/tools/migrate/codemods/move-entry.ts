/**
 * An entry that moved into another one under the same export names: every place
 * a script names it as a module (`import … from`, `export … from`, `import()`,
 * `require()`, an `import('…')` type) names the entry that took its exports.
 * Only the specifier changes, inside the quotes the file uses. Where the taking
 * entry lacks some of the names, a place that takes only those goes to the
 * entry that has them, and one that mixes both, or whose names cannot be read,
 * is reported and left.
 */
import { PACKAGE_NAME, loadTsMorph, referencesTo } from '../ast';
import type { CodemodConflict, CodemodImplementation, TextEdit } from '../types';
import type { CallExpression, Identifier, Node, SourceFile, StringLiteral } from 'ts-morph';

export interface MovedEntry {
  readonly id: string;
  readonly summary: string;
  readonly ledgerEntry: number;
  /** The entry that left, without the package name: `payload`. */
  readonly from: string;
  /** The entry that exports its names now; `''` for the root. */
  readonly to: string;
  /** The names `to` does not export, what a script calls apart from the types, and the entry that has them. */
  readonly elsewhere?: {
    readonly values: readonly string[];
    readonly types: readonly string[];
    readonly to: string;
  };
}

const specifierOf = (entry: string): string =>
  entry === '' ? PACKAGE_NAME : `${PACKAGE_NAME}/${entry}`;

/** Whether the literal is where a module is named, and not a string that happens to read the same. */
function namesModule(literal: StringLiteral): boolean {
  const { Node: N } = loadTsMorph();
  const parent = literal.getParent();
  if (
    N.isImportDeclaration(parent) ||
    N.isExportDeclaration(parent) ||
    N.isExternalModuleReference(parent)
  ) {
    return true;
  }
  // `import('…').Name` in a type position.
  if (N.isLiteralTypeNode(parent)) return N.isImportTypeNode(parent.getParent());
  if (!N.isCallExpression(parent) || parent.getArguments()[0] !== literal) return false;
  const callee = parent.getExpression();
  return N.isImportExpression(callee) || (N.isIdentifier(callee) && callee.getText() === 'require');
}

/**
 * The members a script reads off the one name that holds the module: `core.bind`, the type
 * `core.FieldName`. `undefined` where the name is used in any other way, handed on or read by
 * a computed key, where the script reads no member off it, and in the script of a component
 * file, whose template reads the name too. Uses are told by symbol, so an inner name of the
 * same spelling does not count.
 */
function namesReadOff(
  holder: Identifier,
  declaration: Node,
  template: boolean,
): readonly string[] | undefined {
  const { Node: N } = loadTsMorph();
  const symbol = holder.getSymbol();
  if (template || symbol === undefined) return undefined;
  const names = new Set<string>();
  const uses = referencesTo(holder.getSourceFile(), {
    local: holder.getText(),
    symbol,
    declaration,
  });
  for (const { node, kind } of uses) {
    const parent = node.getParent();
    if (kind !== 'reference') return undefined;
    if (N.isPropertyAccessExpression(parent) && parent.getExpression() === node) {
      names.add(parent.getName());
    } else if (N.isQualifiedName(parent) && parent.getLeft() === node) {
      names.add(parent.getRight().getText());
    } else {
      return undefined;
    }
  }
  return names.size === 0 ? undefined : [...names];
}

/**
 * The names a script takes from a module it loads by a call: the keys of the pattern the value
 * is destructured into, the member read off the call, or the members read off the name that
 * holds the value. A call that stands as a statement takes none. `undefined` for an `import()`
 * that is not awaited, whose value is a promise, and for a name the script exports.
 */
function namesOfLoaded(call: CallExpression, template: boolean): readonly string[] | undefined {
  const { Node: N } = loadTsMorph();
  let value: Node = call;
  let loaded = !N.isImportExpression(call.getExpression());
  for (
    let outer = value.getParent();
    outer !== undefined && (N.isAwaitExpression(outer) || N.isParenthesizedExpression(outer));
    outer = value.getParent()
  ) {
    loaded ||= N.isAwaitExpression(outer);
    value = outer;
  }
  const taker = value.getParent();
  if (N.isExpressionStatement(taker)) return [];
  if (!loaded) return undefined;
  if (N.isPropertyAccessExpression(taker) && taker.getExpression() === value) {
    return [taker.getName()];
  }
  if (!N.isVariableDeclaration(taker) || taker.getInitializer() !== value) return undefined;
  const bound = taker.getNameNode();
  // An exported name hands the module on to files this one does not see.
  if (N.isIdentifier(bound)) {
    return taker.isExported() ? undefined : namesReadOff(bound, taker, template);
  }
  if (!N.isObjectBindingPattern(bound)) return undefined;
  const names: string[] = [];
  for (const element of bound.getElements()) {
    const key = element.getPropertyNameNode() ?? element.getNameNode();
    if (element.getDotDotDotToken() !== undefined) return undefined;
    if (N.isIdentifier(key)) names.push(key.getText());
    else if (N.isStringLiteral(key)) names.push(key.getLiteralText());
    else return undefined;
  }
  return names;
}

/**
 * The exported names a place takes from the module it names. `undefined` where they cannot be
 * read: `export *`, a default import, a value that is handed on, a pattern with a rest, a name
 * nothing reads.
 */
function namesTaken(literal: StringLiteral, template: boolean): readonly string[] | undefined {
  const { Node: N } = loadTsMorph();
  const parent = literal.getParent();
  if (N.isImportDeclaration(parent)) {
    if (parent.getDefaultImport() !== undefined) return undefined;
    const namespace = parent.getNamespaceImport();
    if (namespace !== undefined) return namesReadOff(namespace, parent, template);
    return parent.getNamedImports().map((specifier) => specifier.getName());
  }
  if (N.isExportDeclaration(parent)) {
    return parent.isNamespaceExport()
      ? undefined
      : parent.getNamedExports().map((specifier) => specifier.getName());
  }
  if (N.isLiteralTypeNode(parent)) {
    const qualifier = parent.getParentIfKind(loadTsMorph().SyntaxKind.ImportType)?.getQualifier();
    // `import('…').Outer.Inner` takes `Outer` from the module.
    return qualifier === undefined ? undefined : [qualifier.getText().split('.')[0] ?? ''];
  }
  return N.isCallExpression(parent) ? namesOfLoaded(parent, template) : undefined;
}

export function movedEntry(entry: MovedEntry): CodemodImplementation {
  const from = specifierOf(entry.from);
  const to = specifierOf(entry.to);
  const values = entry.elsewhere?.values ?? [];
  const types = entry.elsewhere?.types ?? [];
  const elsewhere = new Set([...values, ...types]);
  const other = specifierOf(entry.elsewhere?.to ?? entry.to);
  return {
    id: entry.id,
    summary: entry.summary,
    ledgerEntry: entry.ledgerEntry,
    apply: (script: SourceFile, template: boolean) => {
      const { SyntaxKind } = loadTsMorph();
      const edits: TextEdit[] = [];
      const conflicts: CodemodConflict[] = [];
      for (const literal of script.getDescendantsOfKind(SyntaxKind.StringLiteral)) {
        if (literal.getLiteralValue() !== from || !namesModule(literal)) continue;
        const taken = namesTaken(literal, template);
        if (taken === undefined && elsewhere.size > 0) {
          conflicts.push({
            codemod: entry.id,
            reason: `\`${from}\` is gone and its names are in two entries now: this takes the module whole, so name \`${to}\`, or \`${other}\` for ${values.join(', ')} and their types`,
            line: literal.getStartLineNumber(),
          });
          continue;
        }
        const names = taken ?? [];
        const away = names.filter((name) => elsewhere.has(name));
        if (away.length > 0 && away.length < names.length) {
          const stay = names.filter((name) => !elsewhere.has(name));
          conflicts.push({
            codemod: entry.id,
            reason: `\`${from}\` is gone and its names are in two entries now: take ${stay.join(', ')} from \`${to}\` and ${away.join(', ')} from \`${other}\``,
            line: literal.getStartLineNumber(),
          });
          continue;
        }
        // Between the quotes, so the file keeps the ones it uses.
        edits.push({
          start: literal.getStart() + 1,
          end: literal.getEnd() - 1,
          text: away.length > 0 ? other : to,
        });
      }
      return { edits, conflicts };
    },
  };
}
