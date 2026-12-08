import { migrate } from '../server/migrate';
import { rawPool as pool } from '../server/db';
migrate().then(() => pool.end()).catch((e) => { console.error(e); process.exit(1); });
