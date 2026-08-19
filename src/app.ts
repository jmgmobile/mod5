import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';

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

// Middleware de manejo de errores genérico, al final de la cadena. Los bloques siguientes
// (Block 3/4) lo poblarán con el mapeo de errores tipados (ValidationError, ConflictError,
// UnauthorizedError). Acá solo cubre el fallback: cualquier excepción no capturada se
// responde como 500 sin exponer el stack en el body.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  res.status(500).json({ error: 'Internal Server Error' });
});
