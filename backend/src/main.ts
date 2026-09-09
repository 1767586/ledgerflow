import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ResponseInterceptor } from './common/response/response.interceptor';

/**
 * 应用入口：阶段 1 装配
 *   - 全局前缀 /api/v1（健康检查 /health 排除）
 *   - 全局 ValidationPipe：whitelist + forbidNonWhitelisted + transform
 *   - 全局响应拦截器：包成 { code, message, data } 信封
 *   - 全局异常过滤器：所有异常转统一信封
 *   - CORS：credentials=true；origin 从 CORS_ORIGIN 解析（逗号分隔），**禁止 ***
 *   - Swagger：/api/v1/docs
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    logger: ['log', 'warn', 'error'],
  });

  // 1. 全局前缀
  app.setGlobalPrefix('api/v1', { exclude: ['health'] });

  // 2. CORS（REQUIREMENTS §2.5 / §6.2 v1.2）
  const corsOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (corsOrigins.includes('*')) {
    throw new Error(
      '[bootstrap] CORS_ORIGIN must not contain "*" because credentials=true is required.',
    );
  }

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // 3. 全局 ValidationPipe（REQUIREMENTS §9.1）
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  );

  // 4. 统一响应 / 异常（REQUIREMENTS §8.2 / §8.3）
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());

  // 5. Swagger（REQUIREMENTS §2.5 / §8.4）
  const swaggerConfig = new DocumentBuilder()
    .setTitle('LedgerFlow API')
    .setDescription('个人记账系统 REST API 文档（REQUIREMENTS v1.2）')
    .setVersion('0.1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'access-token')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/v1/docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  // 6. 启动
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);

  const url = await app.getUrl();
  Logger.log(`🚀 Backend listening at ${url}`, 'Bootstrap');
  Logger.log(`📚 Swagger docs at   ${url}/api/v1/docs`, 'Bootstrap');
  Logger.log(`❤️  Health check at  ${url}/health`, 'Bootstrap');
  Logger.log(`🌐 CORS origins:     ${corsOrigins.join(', ')}`, 'Bootstrap');
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[bootstrap] fatal:', err);
  process.exit(1);
});
