import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { json, type NextFunction, type Request, type Response } from "express";
import { join } from "node:path";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.use(json({ limit: "5mb" }));
  app.setGlobalPrefix("api");
  app.useGlobalPipes(
    new ValidationPipe({
      forbidNonWhitelisted: true,
      transform: true,
      whitelist: true,
    }),
  );
  app.enableShutdownHooks();
  if (process.env.BILANS_LOCAL === "1") {
    const web = join(__dirname, "../../web/dist");
    app.useStaticAssets(web);
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method === "GET" && !/^\/api(?:\/|$)/i.test(req.path) && req.accepts("html")) {
        return res.sendFile(join(web, "index.html"));
      }
      next();
    });
  }
  const host = process.env.K_SERVICE && process.env.BILANS_LOCAL !== "1" ? "0.0.0.0" : "127.0.0.1";
  await app.listen(Number(process.env.PORT ?? 8080), host);
}

void bootstrap();
