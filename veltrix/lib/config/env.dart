/// Runtime configuration for the VELTRIX Flutter client.
///
/// Override the Supabase project at build time with:
///   flutter run --dart-define=SUPABASE_URL=... --dart-define=SUPABASE_ANON_KEY=...
/// or with `--dart-define-from-file=env.json`.
class AppConfig {
  const AppConfig._();

  static const String brandName = 'VELTRIX';
  static const String tagline = 'Automate. Publish. Amplify.';
  static const String appVersion = '1.0.0';

  static const String supabaseUrl = String.fromEnvironment(
    'SUPABASE_URL',
    defaultValue: 'https://wjakwgrqclxwwxkcqnkk.supabase.co',
  );
  static const String supabaseAnonKey = String.fromEnvironment(
    'SUPABASE_ANON_KEY',
    defaultValue: 'sb_publishable_CuIdGH047nVPnYP5sOno4Q_a8bniGwA',
  );
  static const String webAppUrl = String.fromEnvironment(
    'APP_URL',
    defaultValue: 'https://tk-tk-scraper.vercel.app',
  );

  static String get baseWeb => webAppUrl.replaceAll(RegExp(r'/$'), '');
  static String get connectionsUrl => '$baseWeb/dashboard/connections';
  static String get settingsUrl => '$baseWeb/dashboard/settings';
  static String get billingUrl => '$baseWeb/dashboard/billing';
  static String get docsUrl => '$baseWeb/docs';
  static String get privacyUrl => '$baseWeb/legal/privacy';
  static String get termsUrl => '$baseWeb/legal/terms';
  static String get helpUrl => '$baseWeb/docs';

  static const String notConfiguredMessage =
      "VELTRIX isn't connected to a Supabase project yet — add SUPABASE_URL and "
      'SUPABASE_ANON_KEY at build time to enable this action.';
}

/// Error type thrown by the data layer. [message] is safe to show to users.
class BackendException implements Exception {
  BackendException(this.message, {this.code, this.status});

  final String message;
  final String? code;
  final int? status;

  @override
  String toString() => message;
}

/// Thrown for any attempted write while the app has no backend configured.
class BackendNotConfiguredException extends BackendException {
  BackendNotConfiguredException()
      : super(AppConfig.notConfiguredMessage, code: 'not_configured');
}

void assertWritable(bool live) {
  if (!live) throw BackendNotConfiguredException();
}

/// True when the backend rejected a query because a column does not exist
/// yet (older database schema). Services use this to degrade gracefully —
/// e.g. read a brand without its logo_url column instead of failing.
bool isMissingColumnError(Object error) {
  final message = error is BackendException
      ? '${error.code ?? ''} ${error.message}'
      : '$error';
  return RegExp(
    r'42703|PGRST204|does not exist|Could not find the .* column',
    caseSensitive: false,
  ).hasMatch(message);
}

/// Turn a backend failure into a message that is safe to show.
String readError(String? error, String fallback) {
  if (error == null || error.trim().isEmpty) return fallback;
  final message = error.trim();
  if (RegExp(r'permission denied|row-level security|JWT', caseSensitive: false)
      .hasMatch(message)) {
    return "You don't have permission for this action. Sign in again or check your plan.";
  }
  if (RegExp(r'Failed to fetch|Network request failed|timed out',
          caseSensitive: false)
      .hasMatch(message)) {
    return 'Network problem — check your connection and try again.';
  }
  return message;
}

/// Human-friendly error text for any thrown object.
String friendlyError(Object error, [String fallback = 'Something went wrong.']) {
  if (error is BackendException) return readError(error.message, fallback);
  return readError(error.toString(), fallback);
}
