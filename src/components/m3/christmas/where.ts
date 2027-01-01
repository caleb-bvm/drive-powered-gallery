/** Christmas is for the public site: the gallery of a client and a quote stay as they are. */
export const dressed = (pathname: string) => !/^\/(quote|gallery)/.test(pathname);
