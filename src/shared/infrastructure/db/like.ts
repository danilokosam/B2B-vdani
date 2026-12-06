/** `%search%` for ILIKE, with LIKE wildcards (and the escape character) in the user's text escaped. */
export const likePattern = (search: string): string => `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
