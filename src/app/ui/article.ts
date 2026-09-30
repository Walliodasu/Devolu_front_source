/**
 * Rend lisible une référence d'article telle que le backend la cite dans une `LigneCalcul`.
 *
 * Le backend emploie deux écritures : de la prose (« C. civ. art. 757 », « CGI art. 784 ») quand le
 * résolveur écrit lui-même la citation, et le **code interne du référentiel** (« CGI-757-B »,
 * « CCIV-1401 ») quand il recopie l'`article_code` d'un abattement, d'un barème ou d'une
 * exonération — voir `tests/unit/test_tracabilite.py` côté backend, qui documente ce double usage.
 * Le code est la bonne clé technique (il est vérifié contre `articles.yaml`), mais il n'a rien à
 * faire sous les yeux de quelqu'un qui lit sa succession.
 *
 * Toute chaîne qui n'a pas la forme d'un code est renvoyée telle quelle : c'est déjà de la prose.
 */
export function articleLisible(article: string): string {
  const code = /^(CGI|CCIV)-([0-9A-Za-z]+(?:-[0-9A-Za-z]+)*)$/.exec(article.trim());
  if (!code) {
    return article;
  }
  const [, texte, reste] = code;
  const morceaux = reste.split('-');
  // Un dernier morceau alphabétique est un suffixe (« B », « bis », « I ») : il se sépare par une
  // espace (« 757 B », « 796-0 bis », « 990 I »), les autres restent liés par un tiret.
  const dernier = morceaux[morceaux.length - 1];
  const numero =
    morceaux.length > 1 && /^[A-Za-z]+$/.test(dernier)
      ? `${morceaux.slice(0, -1).join('-')} ${dernier}`
      : morceaux.join('-');
  return texte === 'CGI' ? `CGI art. ${numero}` : `C. civ. art. ${numero}`;
}
