import app from './app.js';

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT deve ser um número de 1 a 65535.');
}

app.listen(port, '127.0.0.1', () => {
  console.log('Sistema de Gestão Contábil · http://127.0.0.1:' + port + '/api/v1');
});
