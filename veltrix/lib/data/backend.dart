import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../config/env.dart';
import '../config/secure_store.dart';

/// Persisted Supabase auth session.
class AuthSession {
  const AuthSession({
    required this.accessToken,
    required this.refreshToken,
    required this.expiresAt,
    required this.email,
    required this.userId,
  });

  final String accessToken;
  final String refreshToken;
  final int expiresAt; // milliseconds since epoch
  final String email;
  final String userId;

  Map<String, dynamic> toJson() => {
        'access_token': accessToken,
        'refresh_token': refreshToken,
        'expires_at': expiresAt,
        'email': email,
        'user_id': userId,
      };

  factory AuthSession.fromJson(Map<String, dynamic> j) => AuthSession(
        accessToken: '${j['access_token'] ?? ''}',
        refreshToken: '${j['refresh_token'] ?? ''}',
        expiresAt: (j['expires_at'] as num?)?.toInt() ?? 0,
        email: '${j['email'] ?? ''}',
        userId: '${j['user_id'] ?? ''}',
      );

  factory AuthSession.fromAuthResponse(Map<String, dynamic> j) {
    final user = (j['user'] as Map?)?.cast<String, dynamic>() ?? const {};
    final expiresIn = (j['expires_in'] as num?)?.toInt() ?? 3600;
    return AuthSession(
      accessToken: '${j['access_token'] ?? ''}',
      refreshToken: '${j['refresh_token'] ?? ''}',
      expiresAt: DateTime.now().millisecondsSinceEpoch + expiresIn * 1000,
      email: '${user['email'] ?? ''}',
      userId: '${user['id'] ?? ''}',
    );
  }
}

/// Thin, dependency-light Supabase client (GoTrue auth + PostgREST).
///
/// Only the operations the VELTRIX app needs are implemented. Every query
/// carries the signed-in user's JWT and is scoped by row-level security;
/// the app never holds a service-role key.
class Backend {
  Backend({
    required this.url,
    required this.anonKey,
    SecureStore? store,
    http.Client? httpClient,
  })  : _store = store ?? SecureStore(),
        _http = httpClient ?? http.Client();

  final String url;
  final String anonKey;
  final SecureStore _store;
  final http.Client _http;

  static const String _sessionKey = 'veltrix.auth.session';
  static const Duration _timeout = Duration(seconds: 25);

  AuthSession? session;

  bool get isLive => url.trim().isNotEmpty && anonKey.trim().isNotEmpty;
  String get _base => url.trim().replaceAll(RegExp(r'/$'), '');
  String? get sessionEmail => session?.email;
  String? get userId => session?.userId;

  Future<void> init() async {
    if (!isLive) return;
    try {
      final raw = await _store.read(_sessionKey);
      if (raw == null || raw.isEmpty) return;
      final j = jsonDecode(raw) as Map<String, dynamic>;
      final restored = AuthSession.fromJson(j);
      if (restored.accessToken.isEmpty) return;
      session = restored;
      if (_expired(restored)) {
        try {
          await _refresh();
        } catch (_) {
          // Keep the expired session for now — a request will decide whether
          // to refresh or sign out; the gate still shows the landing page.
        }
      }
    } catch (_) {
      session = null;
    }
  }

  bool _expired(AuthSession s) =>
      DateTime.now().millisecondsSinceEpoch >= s.expiresAt - 60000;

  Future<void> _saveSession(AuthSession s) async {
    session = s;
    await _store.write(_sessionKey, jsonEncode(s.toJson()));
  }

  Future<void> _clearSession() async {
    session = null;
    await _store.remove(_sessionKey);
  }

  Map<String, String> _headers({bool auth = true, Map<String, String>? extra}) => {
        'apikey': anonKey,
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        if (auth) 'Authorization': 'Bearer ${session?.accessToken ?? anonKey}',
        ...?extra,
      };

  /* ------------------------------------------------------------- transport */

  Future<dynamic> _sendRaw(
    String method,
    Uri uri, {
    Map<String, String>? headers,
    Object? body,
  }) async {
    late http.Response res;
    try {
      final req = http.Request(method, uri);
      req.headers.addAll(headers ?? const {});
      if (body != null) req.body = jsonEncode(body);
      final streamed = await _http.send(req).timeout(_timeout);
      res = await http.Response.fromStream(streamed);
    } on TimeoutException {
      throw BackendException(
        'Network problem — check your connection and try again.',
        code: 'network',
      );
    } on http.ClientException {
      throw BackendException(
        'Network problem — check your connection and try again.',
        code: 'network',
      );
    } catch (_) {
      throw BackendException(
        'Network problem — check your connection and try again.',
        code: 'network',
      );
    }

    dynamic data;
    if (res.body.isNotEmpty) {
      try {
        data = jsonDecode(res.body);
      } catch (_) {
        data = res.body;
      }
    }

    if (res.statusCode >= 400) {
      var msg = 'Request failed (${res.statusCode}).';
      String? code;
      if (data is Map) {
        final m = data.cast<String, dynamic>();
        msg = '${m['message'] ?? m['msg'] ?? m['error_description'] ?? m['error'] ?? m['hint'] ?? msg}';
        code = m['code']?.toString() ?? m['error_code']?.toString();
      } else if (data is String && data.trim().isNotEmpty) {
        msg = data.trim();
      }
      throw BackendException(msg, code: code, status: res.statusCode);
    }
    return data;
  }

  Map<String, dynamic> _asMap(dynamic data) {
    if (data is Map) return data.cast<String, dynamic>();
    if (data is List && data.isNotEmpty && data.first is Map) {
      return (data.first as Map).cast<String, dynamic>();
    }
    return const {};
  }

  /* ------------------------------------------------------------------ auth */

  Future<Map<String, dynamic>> _tokenRequest(
    String grantOrPath,
    Map<String, dynamic> body,
  ) async {
    final uri = Uri.parse('$_base/auth/v1/$grantOrPath');
    final data = await _sendRaw(
      'POST',
      uri,
      headers: {
        'apikey': anonKey,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: body,
    );
    return _asMap(data);
  }

  Future<void> signIn(String email, String password) async {
    final j = await _tokenRequest(
      'token?grant_type=password',
      {'email': email, 'password': password},
    );
    final s = AuthSession.fromAuthResponse(j);
    if (s.accessToken.isEmpty) {
      throw BackendException('Could not sign in. Please try again.');
    }
    await _saveSession(s);
  }

  /// Returns `true` when the account needs email confirmation before sign-in.
  Future<bool> signUp(String email, String password) async {
    final j = await _tokenRequest('signup', {'email': email, 'password': password});
    if (j['access_token'] != null) {
      final s = AuthSession.fromAuthResponse(j);
      if (s.accessToken.isNotEmpty) {
        await _saveSession(s);
        return false;
      }
    }
    return true;
  }

  Future<void> signOut() async {
    if (session != null) {
      try {
        await _sendRaw(
          'POST',
          Uri.parse('$_base/auth/v1/logout'),
          headers: _headers(),
        );
      } catch (_) {
        // Even if the server call fails, clear the local session.
      }
    }
    await _clearSession();
  }

  Future<void> resetPassword(String email) async {
    final uri = Uri.parse('$_base/auth/v1/recover')
        .replace(queryParameters: {'redirect_to': '${AppConfig.baseWeb}/login'});
    await _sendRaw(
      'POST',
      uri,
      headers: {
        'apikey': anonKey,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: {'email': email},
    );
  }

  Future<void> _refresh() async {
    final current = session;
    if (current == null) return;
    final j = await _tokenRequest(
      'token?grant_type=refresh_token',
      {'refresh_token': current.refreshToken},
    );
    final next = AuthSession.fromAuthResponse(j);
    if (next.accessToken.isEmpty) {
      throw BackendException('Session expired — sign in again.', code: 'expired');
    }
    final merged = AuthSession(
      accessToken: next.accessToken,
      refreshToken: next.refreshToken.isEmpty ? current.refreshToken : next.refreshToken,
      expiresAt: next.expiresAt,
      email: next.email.isEmpty ? current.email : next.email,
      userId: next.userId.isEmpty ? current.userId : next.userId,
    );
    await _saveSession(merged);
  }

  /* -------------------------------------------------------------- postgrest */

  Future<dynamic> rest(
    String method,
    String table, {
    Map<String, String>? query,
    Map<String, String>? extraHeaders,
    Object? body,
    bool retryOnAuth = true,
  }) async {
    if (!isLive) {
      throw BackendException(AppConfig.notConfiguredMessage,
          code: 'not_configured');
    }
    if (session != null && _expired(session!)) {
      try {
        await _refresh();
      } catch (_) {
        await _clearSession();
      }
    }
    final uri = Uri.parse('$_base/rest/v1/$table')
        .replace(queryParameters: (query == null || query.isEmpty) ? null : query);
    try {
      return await _sendRaw(
        method,
        uri,
        headers: _headers(extra: extraHeaders),
        body: body,
      );
    } on BackendException catch (e) {
      if (e.status == 401 && retryOnAuth && session != null) {
        try {
          await _refresh();
        } catch (_) {
          await _clearSession();
          rethrow;
        }
        return _sendRaw(
          method,
          uri,
          headers: _headers(extra: extraHeaders),
          body: body,
        );
      }
      rethrow;
    }
  }

  List<Map<String, dynamic>> _asRows(dynamic data) {
    if (data is List) {
      return data
          .whereType<Map>()
          .map((e) => e.cast<String, dynamic>())
          .toList();
    }
    if (data is Map) return [data.cast<String, dynamic>()];
    return const [];
  }

  Future<List<Map<String, dynamic>>> select(
    String table, {
    required String columns,
    Map<String, String>? filters,
    String? orderColumn,
    bool ascending = true,
    int? from,
    int? to,
    String? or,
    String? ilikeColumn,
    String? ilikeTerm,
    int? limit,
  }) async {
    final q = <String, String>{'select': columns, ...?filters};
    if (orderColumn != null) {
      q['order'] = '$orderColumn.${ascending ? 'asc' : 'desc'}';
    }
    if (or != null && or.isNotEmpty) q['or'] = '($or)';
    if (ilikeColumn != null && ilikeTerm != null && ilikeTerm.trim().isNotEmpty) {
      final term = ilikeTerm.trim().replaceAll(RegExp(r'[%_]'), '');
      if (term.isNotEmpty) q[ilikeColumn] = 'ilike.%$term%';
    }
    Map<String, String>? headers;
    if (from != null) {
      final end = to ?? from + 19;
      headers = {'Range-Unit': 'items', 'Range': '$from-$end'};
    }
    if (limit != null) q['limit'] = '$limit';
    final data = await rest('GET', table, query: q, extraHeaders: headers);
    return _asRows(data);
  }

  Future<List<Map<String, dynamic>>> insert(
    String table,
    Map<String, dynamic> row, {
    bool returning = true,
  }) async {
    final data = await rest(
      'POST',
      table,
      body: row,
      extraHeaders: {'Prefer': returning ? 'return=representation' : 'return=minimal'},
    );
    return _asRows(data);
  }

  Future<void> update(
    String table,
    Map<String, dynamic> patch,
    Map<String, String> filters,
  ) async {
    await rest(
      'PATCH',
      table,
      query: filters,
      body: patch,
      extraHeaders: const {'Prefer': 'return=minimal'},
    );
  }

  Future<void> delete(String table, Map<String, String> filters) async {
    await rest(
      'DELETE',
      table,
      query: filters,
      extraHeaders: const {'Prefer': 'return=minimal'},
    );
  }

  Future<void> upsert(
    String table,
    Map<String, dynamic> row, {
    required String onConflict,
  }) async {
    await rest(
      'POST',
      table,
      query: {'on_conflict': onConflict},
      body: row,
      extraHeaders: const {'Prefer': 'resolution=merge-duplicates,return=minimal'},
    );
  }

  Future<dynamic> rpc(String fn, [Map<String, dynamic>? body]) {
    return rest('POST', 'rpc/$fn', body: body ?? const {});
  }
}
