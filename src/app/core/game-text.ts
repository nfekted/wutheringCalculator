/** Translator of the game terms the engines write into their rows (names in `game` of the root i18n); the app sets it at start */
let translator: (key: string) => string = key => key;

export function setGameText(translate: (key: string) => string): void {
  translator = translate;
}

export function gameText(key: string): string {
  return translator(key);
}
