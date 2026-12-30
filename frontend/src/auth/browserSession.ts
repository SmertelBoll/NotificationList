// Only a browser has other tabs and a storage it may clear by itself (browserSession.web.ts).
export const onAccountChangedElsewhere = (_key: string, _userId: string | undefined) => () => {};
export const askToKeepStorage = () => {};
