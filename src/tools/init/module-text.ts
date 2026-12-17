/**
 * Reads what a project's module says without running it: whether its default
 * export is written as a function, and which environment variables its
 * `defineEnvVars` call declares. Comments and strings are blanked first, so a
 * word in either reads as nothing; what cannot be read off the text is said so.
 */

/**
 * What may follow parentheses around the whole default: a type-only `as` or
 * `satisfies` with one named type, which leaves the value as it is, then the
 * end of the statement. A line break ends it only before a word that is no
 * operator: a call, an operator or a comma on the next line continues it.
 */
const TYPE_ONLY_END =
  /^[ \t]*(?:(?:as|satisfies)[ \t]+[A-Za-z_$][\w$.]*(?:<[\w$.,\s<>[\]|]*>)?[ \t]*)?(?:;|$|\r?\n(?=\s*(?:$|(?!(?:in|instanceof|as|satisfies)\b)[A-Za-z_$@])))/u;

/**
 * Type arguments right before a call, as TypeScript reads `f<A, B>(x)`: names,
 * joined by `,`, `|` or `&` and nested two levels deep, between a `<` and the
 * `>` that closes it, with a parenthesis after them; the commas in them are no
 * expression's. A comparison is none: `a < 2 || b, c > (d)` holds a number
 * and `||`, which no type argument does, so its comma stays.
 */
const TYPE_NAME = String.raw`[A-Za-z_$][\w$.]*(?:\[\])*`;
const typeList = (type: string): string => String.raw`<\s*${type}(?:\s*[,|&]\s*${type})*\s*>`;
const TYPE_ARGUMENTS = new RegExp(
  typeList(`${TYPE_NAME}(?:${typeList(`${TYPE_NAME}(?:${typeList(TYPE_NAME)})?`)})?`) +
    String.raw`(?=\s*\()`,
  'gu',
);

/** A function or an arrow at the start of an expression. */
const FUNCTION_START =
  /^(?:async\s+)?(?:function\b|\([^()]*\)\s*(?::[^=;]*)?=>|[A-Za-z_$][\w$]*\s*=>)/u;

/**
 * Whether the code's default export is written as a function: the Astro and
 * Nuxt configs import the authorizer module's default and call it. A function
 * right after `export default` is the whole default, as the grammar has it.
 * Parentheses around it are read past where they hold one function and only a
 * cast follows them; a call as in `(() => false)()`, a comma or an operator
 * exports another value.
 */
export function exportsDefaultFunction(source: string): boolean {
  const { code } = blanked(source);
  const found = /\bexport\s+default\s+/u.exec(code);
  if (found === null) return false;
  const rest = code.slice(found.index + found[0].length);
  return FUNCTION_START.test(rest) || parenthesizedFunction(rest);
}

/** Whether `code` opens with parentheses around one function that only a cast follows. */
function parenthesizedFunction(code: string): boolean {
  const close = code.startsWith('(') ? closingParenthesis(code) : undefined;
  if (close === undefined || !TYPE_ONLY_END.test(code.slice(close + 1))) return false;
  const inner = code.slice(1, close).trim();
  return wholeFunction(inner) || parenthesizedFunction(inner);
}

/**
 * Whether `code`, read to its end, is one function: an arrow's body reaches to
 * a comma of its own level, and a function's ends with its brace, after which
 * anything makes another value of it; a brace right after a brace closes a
 * return type such as `: { a: 1 }` and opens the body.
 */
function wholeFunction(source: string): boolean {
  const code = source.replace(TYPE_ARGUMENTS, (list) => ' '.repeat(list.length));
  const start = FUNCTION_START.exec(code);
  if (start === null) return false;
  const arrow = start[0].endsWith('=>');
  let depth = 0;
  for (let index = start[0].length; index < code.length; index += 1) {
    const char = code.charAt(index);
    if ('([{'.includes(char)) depth += 1;
    else if (char === ',' && depth === 0) return false;
    else if (')]}'.includes(char) && --depth === 0 && char === '}' && !arrow) {
      const after = code.slice(index + 1).trim();
      if (!after.startsWith('{')) return after === '';
    }
  }
  return arrow;
}

/** Where the parenthesis that opens `code` closes, in code with strings blanked. */
function closingParenthesis(code: string): number | undefined {
  let depth = 0;
  for (let index = 0; index < code.length; index += 1) {
    if (code.charAt(index) === '(') depth += 1;
    else if (code.charAt(index) === ')' && --depth === 0) return index;
  }
  return undefined;
}

/**
 * The variables `export const variables = defineEnvVars({...})` declares, the
 * export SvelteKit reads, each with the module that exports it:
 * `$app/env/public` for `public: true`, `$app/env/private` otherwise.
 * Undefined where the declarations cannot be read off the text: no such
 * export outside strings and comments, a spread or a computed key, a name
 * bound elsewhere, a `public` that is not a literal (an accessor or a method
 * named `public` included), an option's key with an
 * escape in it (`'\u0070ublic'` is `public`).
 */
export function declaredEnvironment(source: string): Map<string, string> | undefined {
  const { text, code } = blanked(source);
  const call = /\bexport\s+const\s+variables\s*=\s*defineEnvVars\s*\(\s*\{/u.exec(code);
  const variables = call === null ? undefined : entries(text, call.index + call[0].length - 1);
  if (variables === undefined) return undefined;
  const declared = new Map<string, string>();
  for (const variable of variables) {
    const [, , quoted, bare, value = ''] = KEYED.exec(variable) ?? [];
    const name = quoted ?? bare;
    const options = value.startsWith('{') ? entries(value, 0) : undefined;
    if (name === undefined || options === undefined) return undefined;
    let module = '$app/env/private';
    for (const option of options) {
      if (
        option.startsWith('...') ||
        option.startsWith('[') ||
        /^(?:['"][^'"]*|[\w$]*)\\/u.test(option)
      ) {
        return undefined;
      }
      const setting = /^(?:(['"])public\1|public)\s*(?::\s*([\s\S]*))?$/u.exec(option);
      if (setting === null) {
        // `get public() { … }` or `public() { … }` sets it too, as no literal.
        if (/^(?:(?:get|set|async)\s+|\*\s*)*(?:(['"])public\1|public)\s*\(/u.test(option)) {
          return undefined;
        }
        continue;
      }
      if (setting[2] === 'true') module = '$app/env/public';
      else if (setting[2] !== 'false') return undefined;
    }
    declared.set(name, module);
  }
  return declared;
}

/** `NAME: value` or `'NAME': value`. */
const KEYED = /^(?:(['"])([\w$]+)\1|([A-Za-z_$][\w$]*))\s*:\s*([\s\S]*)$/u;

/**
 * The source with its comments and regular expressions blanked, its strings
 * kept (`text`) and, at the same places, its strings blanked too (`code`): a
 * word in a comment declares nothing, a call in a string is no call, and a
 * brace or a comma in a pattern is no object's.
 */
function blanked(source: string): { readonly text: string; readonly code: string } {
  let text = '';
  let code = '';
  let quote: string | undefined;
  for (let index = 0; index < source.length; index += 1) {
    const char = source.charAt(index);
    const next = source.charAt(index + 1);
    if (quote !== undefined) {
      if (char === '\\') {
        text += char + next;
        code += '  ';
        index += 1;
        continue;
      }
      text += char;
      code += char === quote ? char : ' ';
      if (char === quote) quote = undefined;
    } else if (char === '/' && next === '/') {
      const end = source.indexOf('\n', index);
      index = end === -1 ? source.length : end - 1;
      text += ' ';
      code += ' ';
    } else if (char === '/' && next === '*') {
      const end = source.indexOf('*/', index + 2);
      index = end === -1 ? source.length : end + 1;
      text += ' ';
      code += ' ';
    } else {
      const end = char === '/' ? patternEnd(source, index, code) : undefined;
      if (end !== undefined) {
        // A regular expression is no string: a quote in it opens none.
        text += ' '.repeat(end - index);
        code += ' '.repeat(end - index);
        index = end - 1;
        continue;
      }
      if (char === '"' || char === "'" || char === '`') quote = char;
      text += char;
      code += char;
    }
  }
  return { text, code };
}

/**
 * Where a regular expression that opens at `start` ends, its flags included;
 * undefined where the `/` divides, as it does after a value, or where no
 * closing `/` follows on its line.
 */
function patternEnd(source: string, start: number, code: string): number | undefined {
  const before = code.trimEnd();
  // A postfix `++` or `--` ends a value, so a slash after it divides.
  if (/(?:\+\+|--)$/u.test(before)) return undefined;
  const opens =
    /(?:^|[(,=:[!&|?{};+\-*%<>~^])$/u.test(before) ||
    /\b(?:return|typeof|case|delete|void|throw|in|of|new|yield|await)$/u.test(before);
  if (!opens) return undefined;
  let inClass = false;
  for (let index = start + 1; index < source.length; index += 1) {
    const char = source.charAt(index);
    if (char === '\\') index += 1;
    else if (char === '\n') return undefined;
    else if (char === '[') inClass = true;
    else if (char === ']') inClass = false;
    else if (char === '/' && !inClass) {
      let end = index + 1;
      while (/[a-z]/u.test(source.charAt(end))) end += 1;
      return end;
    }
  }
  return undefined;
}

/**
 * The entries of the object or call whose bracket opens at `open`, split at
 * its own commas; undefined when the bracket does not close.
 */
function entries(text: string, open: number): string[] | undefined {
  const found: string[] = [];
  let depth = 0;
  let quote: string | undefined;
  let start = open + 1;
  for (let index = open; index < text.length; index += 1) {
    const char = text.charAt(index);
    if (quote !== undefined) {
      if (char === '\\') index += 1;
      else if (char === quote) quote = undefined;
      continue;
    }
    if (char === '"' || char === "'" || char === '`') quote = char;
    else if ('{(['.includes(char)) depth += 1;
    else if ('})]'.includes(char)) depth -= 1;
    if (depth !== 0 && (char !== ',' || depth !== 1)) continue;
    found.push(text.slice(start, index).trim());
    start = index + 1;
    if (depth === 0) return found.filter((entry) => entry.length > 0);
  }
  return undefined;
}
