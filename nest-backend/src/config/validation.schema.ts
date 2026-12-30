import * as Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),

  PORT: Joi.number().default(3000),

  // Serverless rent-payment reconciliation. The cron route fails closed if unset.
  CRON_SECRET: Joi.string().min(16).optional().allow(''),
  RENT_PENDING_VERIFY_AFTER_MINUTES: Joi.number().integer().min(1).default(30),
  RENT_RECONCILE_BATCH_SIZE: Joi.number().integer().min(1).max(250).default(25),

  DATABASE_URL: Joi.string().required(),

  JWT_SECRET: Joi.string().required(),
  JWT_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_SECRET: Joi.string().required(),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),

  MAIL_HOST: Joi.string().required(),
  MAIL_PORT: Joi.number().default(587),
  MAIL_USER: Joi.string().required(),
  MAIL_PASS: Joi.string().required(),
  MAIL_FROM: Joi.string().required(),

  PAYSTACK_SECRET_KEY: Joi.string().required(),
  PAYSTACK_PUBLIC_KEY: Joi.string().required(),

  PAYSTACK_BASE_URL: Joi.string()
    .uri()
    .default('https://api.paystack.co'),

  CLOUDINARY_CLOUD_NAME: Joi.string().required(),
  CLOUDINARY_API_KEY: Joi.string().required(),
  CLOUDINARY_API_SECRET: Joi.string().required(),

  KYC_HASH_SECRET: Joi.string().min(32).required(),
  // VOVE ID is the only active KYC provider. Dojah stays out of the active module until that account is activated.
  KYC_PROVIDER: Joi.string().valid('vove').default('vove'),
  KYC_DOCUMENT_PROVIDER: Joi.string().valid('vove').default('vove'),
  // Private key: backend only. Sandbox and production keys are different; VOVE_ENV must match.
  VOVE_API_KEY: Joi.string().required(),
  // Public SDK key for the client. Required for document capture or liveness.
  VOVE_PUBLIC_KEY: Joi.string().optional().allow(''),
  VOVE_ENV: Joi.string().valid('sandbox', 'live').default('sandbox'),
  // Optional host override (defaults: sandbox https://api.voveid.net, live https://api.voveid.com).
  VOVE_API_BASE_URL: Joi.string().uri().optional().allow(''),
  // Flow IDs come from the VOVE dashboard (Flows). All optional except where a feature needs one.
  VOVE_KYC_FLOW_ID: Joi.string().optional().allow(''),
  VOVE_LIVENESS_FLOW_ID: Joi.string().optional().allow(''),
  VOVE_NIN_FLOW_ID: Joi.string().optional().allow(''),
  VOVE_BVN_FLOW_ID: Joi.string().optional().allow(''),
  VOVE_AML_FLOW_ID: Joi.string().optional().allow(''),
  VOVE_FOREIGN_IDENTITY_ROUTES: Joi.string().optional().default('[]'),
  VOVE_AML_SCREENING_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  VOVE_LIVENESS_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  VOVE_DOCUMENT_CAPTURE_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  // Keep false until the document-verification result has been validated in sandbox.
  VOVE_DOCUMENT_AUTO_PASS: Joi.boolean().truthy('true').falsy('false').default(false),
  // Server-side floor for the flow's face match level (0-7). Below it the document goes to manual review.
  VOVE_MIN_FACE_MATCH_LEVEL: Joi.number().integer().min(0).max(7).default(5),
  VOVE_LOOKUP_TIMEOUT_MS: Joi.number().integer().min(1000).max(60000).default(20000),
  VOVE_LOOKUP_POLL_INTERVAL_MS: Joi.number().integer().min(250).max(10000).default(1500),

  // Legacy Dojah settings are accepted only so existing .env files do not break startup.
  // The Dojah service is not registered in the active KYC module and these values are ignored.
  DOJAH_APP_ID: Joi.string().optional().allow(''),
  DOJAH_SECRET_KEY: Joi.string().optional().allow(''),
  DOJAH_BASE_URL: Joi.string().uri().default('https://api.dojah.io'),
  DOJAH_DOCUMENT_ANALYSIS_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  DOJAH_LIVENESS_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  DOJAH_FACE_MATCH_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  DOJAH_AML_SCREENING_ENABLED: Joi.boolean().truthy('true').falsy('false').default(false),
  DOJAH_FACE_MATCH_THRESHOLD: Joi.number().min(0).max(100).default(60),
  DOJAH_FOREIGN_IDENTITY_REGISTRY_JSON: Joi.string().optional().default('{"version":1,"routes":[]}'),

  // Public link used inside document QR codes. Required: the app refuses to
  // start without it, instead of failing later on every document request.
  DOCUMENT_VERIFY_BASE_URL: Joi.string().uri().required(),

  REDIS_HOST: Joi.string().default('localhost'),
  REDIS_PORT: Joi.number().default(6379),
  REDIS_TTL: Joi.number().default(300),

  // TWILIO VALIDATIONS
  TWILIO_ACCOUNT_SID: Joi.string().required(),
  TWILIO_AUTH_TOKEN: Joi.string().required(),
  TWILIO_FROM_NUMBER: Joi.string().required(),

  // GOOGLE MAPS VALIDATIONS
  GOOGLE_MAPS_API_KEY: Joi.string().required(),

  GOOGLE_MAPS_BASE_URL: Joi.string()
    .uri()
    .default('https://maps.googleapis.com/maps/api'),

  // Virtual inspections: how close (in metres) counts as "on site"
  INSPECTION_MAX_DISTANCE_METERS: Joi.number().min(10).max(5000).default(200),

  // Routes API host (routes, commute time, distance matrix)
  GOOGLE_ROUTES_BASE_URL: Joi.string()
    .uri()
    .default('https://routes.googleapis.com'),

  GOOGLE_MAPS_COUNTRY: Joi.string().default('NG'),
  GOOGLE_MAPS_DEFAULT_COUNTRY: Joi.string()
    .pattern(/^[A-Za-z]{2}$/)
    .default('NG'),

  // ADMIN REGISTRATION — optional; route is disabled when unset
  ADMIN_REGISTRATION_SECRET: Joi.string().min(32).allow('').optional(),

  // GOOGLE OAUTH VALIDATIONS
  GOOGLE_CLIENT_ID: Joi.string().required(),

  // GOOGLE AI / GEMINI / VERTEX AI EXPRESS MODE
  GOOGLE_AI_API_KEY: Joi.string().optional(),

  GOOGLE_AI_MODEL: Joi.string().default('gemini-2.0-flash-001'),

  GOOGLE_AI_BASE_URL: Joi.string()
    .uri()
    .default('https://aiplatform.googleapis.com/v1'),
}).custom((value, helpers) => {
  if ((value.VOVE_LIVENESS_ENABLED || value.VOVE_DOCUMENT_CAPTURE_ENABLED) && !value.VOVE_PUBLIC_KEY) {
    return helpers.error('any.custom', {
      message: 'VOVE_PUBLIC_KEY is required when VOVE ID liveness or document capture is enabled',
    });
  }
  if (value.VOVE_LIVENESS_ENABLED && !value.VOVE_LIVENESS_FLOW_ID) {
    return helpers.error('any.custom', {
      message: 'VOVE_LIVENESS_FLOW_ID is required when VOVE_LIVENESS_ENABLED is true',
    });
  }
  if (value.VOVE_AML_SCREENING_ENABLED && !value.VOVE_AML_FLOW_ID) {
    return helpers.error('any.custom', {
      message: 'VOVE_AML_FLOW_ID is required when VOVE_AML_SCREENING_ENABLED is true',
    });
  }
  return value;
});