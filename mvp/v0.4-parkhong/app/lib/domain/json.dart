library;

typedef Json = Map<String, dynamic>;

List<String> strings(Object? v) => (v as List?)?.cast<String>() ?? const [];
