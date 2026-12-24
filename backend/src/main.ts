import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { requestLogger } from './common/request-logger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: 'http://localhost:5173',
    credentials: true,
  });

  app.use(requestLogger);
  app.use(cookieParser());
  app.useGlobalFilters(new AllExceptionsFilter());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Swagger docs — served at /docs. Bearer auth is registered here so
  // "Authorize" in the Swagger UI attaches the JWT the same way the
  // frontend's api.ts prepareHeaders does (Authorization: Bearer <token>).
  // Individual protected controllers still need @ApiBearerAuth() on the
  // class for the lock icon / auth requirement to show against their
  // routes — this just registers the scheme globally.
  const config = new DocumentBuilder()
    .setTitle('Sprintly API')
    .setDescription('Issue tracker backend — projects, issues, comments, activity log.')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  await app.listen(3000);
}
bootstrap();