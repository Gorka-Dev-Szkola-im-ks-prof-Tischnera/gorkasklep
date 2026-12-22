// Uruchamia podane polecenie i w tle pilnuje `adb reverse` dla każdego podłączonego telefonu/emulatora,
// żeby aplikacja widziała lokalny backend pod localhost:8000. Przekierowanie znika po odłączeniu kabla
// i restarcie adb, dlatego jest ponawiane co kilka sekund.
// Użycie: node scripts/with-adb-reverse.js expo start
const { execFile, spawn } = require('node:child_process');

const PORT = 'tcp:8000';
const INTERVAL_MS = 4_000;

const adb = (args) =>
  new Promise((resolve) => {
    // Brak adb albo urządzenia nie może przerwać pracy, więc błąd to po prostu `null`.
    execFile('adb', args, { timeout: 10_000 }, (error, stdout) => resolve(error ? null : stdout));
  });

async function reverseAll() {
  const list = await adb(['devices']);
  const serials = [...(list ?? '').matchAll(/^(\S+)\tdevice\r?$/gm)].map((match) => match[1]);
  await Promise.all(serials.map((serial) => adb(['-s', serial, 'reverse', PORT, PORT])));
}

async function watch() {
  await reverseAll();
  setTimeout(watch, INTERVAL_MS).unref();
}

const [command, ...args] = process.argv.slice(2);
void watch();
const child = spawn(command, args, { stdio: 'inherit', shell: process.platform === 'win32' });
child.on('error', (error) => {
  console.error(error.message);
  process.exit(1);
});
child.on('exit', (code) => process.exit(code ?? 0));
// Ctrl+C trafia też do polecenia; czekamy, aż samo się zamknie.
process.on('SIGINT', () => {});
process.on('SIGTERM', () => child.kill('SIGTERM'));
