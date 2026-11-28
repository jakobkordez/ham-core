import path from 'path';
import { fileURLToPath } from 'url';
import { parseCty, writeCtyData } from './cty-parser';
import { getBigCty } from './get-big-cty';

const OUT_DIR = '../src/data/';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, OUT_DIR);
console.log('Outputting to', outDir);

const TYPE = 'csv';

(async () => {
	const data = await getBigCty(undefined, TYPE);

	writeCtyData(outDir, await parseCty(data, TYPE));
})();
