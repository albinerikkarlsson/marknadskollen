// Finansinspektionens insynsregister svarar ofta inte när frågan kommer från Netlifys vanliga funktioner i USA.
// Samma kod körs därför som edge-funktion, nära användaren i Europa. Svaren cachas som förut.
import handler from '../functions/insyn.mjs';

export default handler;
export const config = { path: '/api/insyn', cache: 'manual' };
