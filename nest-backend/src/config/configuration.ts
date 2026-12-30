export default () => {
  // Get the raw value and ensure it's a string
  let expiresIn = process.env.JWT_EXPIRES_IN || '15m';

  // If it's just a number (like "15"), add the 'm' suffix
  if (/^\d+$/.test(expiresIn)) {
    expiresIn = expiresIn + 'm';
  }

  let refreshExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

  // If it's just a number (like "7"), add the 'd' suffix
  if (/^\d+$/.test(refreshExpiresIn)) {
    refreshExpiresIn = refreshExpiresIn + 'd';
  }

  return {
    port: parseInt(process.env.PORT!, 10) || 3000,
    nodeEnv: process.env.NODE_ENV || 'development',

    database: {
      url: process.env.DATABASE_URL,
    },

    jwt: {
      secret: process.env.JWT_SECRET,
      expiresIn: expiresIn,
      refreshSecret: process.env.JWT_REFRESH_SECRET,
      refreshExpiresIn: refreshExpiresIn,
    },

    mail: {
      host: process.env.MAIL_HOST,
      port: parseInt(process.env.MAIL_PORT!, 10) || 587,
      user: process.env.MAIL_USER,
      pass: process.env.MAIL_PASS,
      from: process.env.MAIL_FROM,
    },

    // OTP DELIVERY CONFIGURATION
    otp: {
      emailProvider:
        (process.env.EMAIL_OTP_PROVIDER as 'twilio' | 'smtp') || 'smtp',
    },

    paystack: {
      secretKey: process.env.PAYSTACK_SECRET_KEY,
      publicKey: process.env.PAYSTACK_PUBLIC_KEY,
      baseUrl:
        process.env.PAYSTACK_BASE_URL || 'https://api.paystack.co',
    },

	  cloudinary: {
	    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
	    apiKey: process.env.CLOUDINARY_API_KEY,
	    apiSecret: process.env.CLOUDINARY_API_SECRET,
	  },

	  dojah: {
	    features: {
	      documentAnalysis: process.env.DOJAH_DOCUMENT_ANALYSIS_ENABLED === 'true',
	      liveness: process.env.DOJAH_LIVENESS_ENABLED === 'true',
	      faceMatch: process.env.DOJAH_FACE_MATCH_ENABLED === 'true',
	      amlScreening: process.env.DOJAH_AML_SCREENING_ENABLED === 'true',
	    },
	    faceMatchThreshold: Number(process.env.DOJAH_FACE_MATCH_THRESHOLD || 60),
	  },

	  redis: {
      // Set REDIS_URL in production (e.g. from Upstash/Redis Cloud):
      // rediss://default:<password>@<host>:<port>
      // REDIS_HOST/REDIS_PORT below are only a fallback for local dev,
      // where Redis usually runs with no password on localhost.
      url: process.env.REDIS_URL,
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT!, 10) || 6379,
      ttl: parseInt(process.env.REDIS_TTL!, 10) || 300,
    },

    // TWILIO CONFIGURATION
    twilio: {
      accountSid: process.env.TWILIO_ACCOUNT_SID,
      authToken: process.env.TWILIO_AUTH_TOKEN,
      fromNumber: process.env.TWILIO_FROM_NUMBER,
      verifyServiceSid: process.env.TWILIO_VERIFY_SERVICE_SID,
    },

    // ADMIN REGISTRATION (POST /admin/registration)
    // Leave ADMIN_REGISTRATION_SECRET unset to disable the route entirely.
    admin: {
      registrationSecret: process.env.ADMIN_REGISTRATION_SECRET,
    },

    // GOOGLE OAUTH CONFIGURATION
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    },

    // VIRTUAL INSPECTIONS
    inspections: {
      // Media or check-ins within this many metres of the property count
      // as "on site" (location_verified = true).
      maxDistanceMeters:
        Number(process.env.INSPECTION_MAX_DISTANCE_METERS) || 200,
    },

    // GOOGLE MAPS CONFIGURATION
    googleMaps: {
      apiKey: process.env.GOOGLE_MAPS_API_KEY,
      baseUrl:
        process.env.GOOGLE_MAPS_BASE_URL ||
        'https://maps.googleapis.com/maps/api',
      // Routes API (routes, commute time, distance matrix) lives on its
      // own host, separate from the classic maps.googleapis.com APIs.
      routesBaseUrl:
        process.env.GOOGLE_ROUTES_BASE_URL ||
        'https://routes.googleapis.com',
      defaultCountry:
        process.env.GOOGLE_MAPS_DEFAULT_COUNTRY ||
        process.env.GOOGLE_MAPS_COUNTRY ||
        'NG',
    },

    // GOOGLE AI / GEMINI / VERTEX AI EXPRESS MODE
    googleAi: {
      apiKey: process.env.GOOGLE_AI_API_KEY,

      // Vertex AI Express Mode model
      model:
        process.env.GOOGLE_AI_MODEL || 'gemini-2.0-flash-001',

      // Vertex AI Express Mode global endpoint
      baseUrl:
        process.env.GOOGLE_AI_BASE_URL ||
        'https://aiplatform.googleapis.com/v1',
    },
  };
};