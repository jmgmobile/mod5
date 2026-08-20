import 'dotenv/config';
import { app } from './app';

// Fail-fast: si falta alguna env var requerida, se aborta acá con un mensaje explícito en vez de
// dejar que `jsonwebtoken`/`pg` fallen más tarde, en medio de un request, con un error no tipado.
const REQUIRED_ENV_VARS = ['JWT_SECRET', 'DATABASE_URL'] as const;

for (const key of REQUIRED_ENV_VARS) {
  if (!process.env[key]) {
    // eslint-disable-next-line no-console
    console.error(`Falta la variable de entorno requerida: ${key}. Abortando.`);
    process.exit(1);
  }
}

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`TurnoApp backend escuchando en el puerto ${PORT}`);
});
