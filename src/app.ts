import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { authRouter } from './routes/auth-routes';

export const app = express();

app.use(
  cors({
    origin: process.env.CORS_ORIGIN,
    credentials: true,
  }),
);
app.use(express.json());
app.use(cookieParser());

app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/auth', authRouter);

// Tipo mínimo para leer `statusCode` de los errores tipados de `models/errors.ts` sin acoplar
// este middleware genérico a esas clases concretas.
type HttpError = Error & { statusCode?: number };

// Middleware de manejo de errores genérico, al final de la cadena. Mapea los errores tipados
// (ValidationError→400, ConflictError→409, UnauthorizedError→401, vía su `statusCode`) al código
// HTTP correspondiente, exponiendo su mensaje (pensado para ser mostrado al usuario). Cualquier
// error sin `statusCode` (no tipado / no controlado) sigue el fallback: 500 sin exponer el stack
// ni el mensaje interno en el body.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: HttpError, _req: Request, res: Response, _next: NextFunction) => {
  if (typeof err.statusCode === 'number') {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  res.status(500).json({ error: 'Internal Server Error' });
});
