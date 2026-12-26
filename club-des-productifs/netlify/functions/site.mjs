import '../../src/netlify.mjs';
import { traiter } from '../../src/app.mjs';

export default (req, context) => traiter(req, { ip: context.ip });
// Les fichiers de public/ (styles, images, polices) restent servis directement.
export const config = { path: '/*', preferStatic: true };
