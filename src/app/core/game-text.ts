/** Translator of the game terms the engines write into their rows (names in `game` of the root i18n); the app sets it at start */
let translator: (key: string, params?: Record<string, string>) => string = key => key;
/** Finds a key in the active language; undefined when it has none */
let finder: (key: string) => string | undefined = () => undefined;

export function setGameText(translate: (key: string, params?: Record<string, string>) => string, find: (key: string) => string | undefined = () => undefined): void {
  translator = translate;
  finder = find;
}

export function gameText(key: string, params?: Record<string, string>): string {
  return translator(key, params);
}

/** A name from the game data (status, buff, hit...) in the active language (`names` of the root i18n, by the English name); the English name when it has none */
export function dataName(name: string): string {
  return finder(`names.${name}`) ?? name;
}

/** A long text from the game data (weapon passive, Echo Skill...) in the active language (`texts` of the root i18n, e.g. `texts.weapon.<id>`); the data text when it has none */
export function dataText(key: string, text: string): string {
  return finder(`texts.${key}`) ?? text;
}
