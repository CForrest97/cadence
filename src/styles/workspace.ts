import { createHash } from 'node:crypto';
import stylesheet from './workspace.css?raw';

// HTML normalizes line endings before the browser checks the CSP hash.
export const workspaceCss = stylesheet.replace(/\r\n?/g, '\n');
export const workspaceCssHash = createHash('sha256').update(workspaceCss).digest('base64');
