import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { parseCty, writeCtyData } from './cty-parser';

const filePath = process.argv[2];
if (!filePath) {
	console.error('Please provide a file path as the first argument');
	process.exit(1);
}

const OUT_DIR = '../src/data/';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, OUT_DIR);
console.log('Outputting to', outDir);

(async () => {
	const type = filePath.split('.').pop();
	if (type !== 'dat' && type !== 'csv') {
		console.error('Invalid file type', type);
		process.exit(1);
	}

	const data = fs.readFileSync(filePath, 'utf8');

	writeCtyData(outDir, await parseCty(data, type));
})();
