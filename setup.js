import { app } from './app.js';
import { prepareDatabase } from './database.js';

try {
  const fixtures = app.seed();
  prepareDatabase(app, fixtures);
  console.log(`Prepared ${app.name} fixtures (${fixtures.pack}).`);
} catch (error) {
  console.error(`Setup failed. ${error.message}`);
  process.exitCode = 1;
}
