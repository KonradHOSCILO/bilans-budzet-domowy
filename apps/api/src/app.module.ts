import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { FirebaseAuthGuard } from "./auth/firebase-auth.guard";
import { FirestoreService } from "./firestore.service";

@Module({
  controllers: [AppController],
  providers: [
    AppService,
    FirestoreService,
    {
      provide: APP_GUARD,
      useClass: FirebaseAuthGuard,
    },
  ],
})
export class AppModule {}
