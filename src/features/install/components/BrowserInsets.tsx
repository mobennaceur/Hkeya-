import type { PropsWithChildren } from 'react';

/** Sur un téléphone, le système donne lui-même les zones sûres. La version `.web` explique pourquoi un navigateur en a besoin. */
export const BrowserInsets = ({ children }: PropsWithChildren) => children;
