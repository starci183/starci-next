{{- define "app.ref" -}}
{{- $ctx := index . 0 -}}{{- $key := index . 1 -}}
{{- if or (eq $key "db") (eq $key "storage") -}}
{{- $base := index (dict "db" "postgresql" "storage" "minio") $key -}}
{{- $ref := required (printf "images.%s must name the pinned backing image" $key) (index $ctx.Values.images $key) -}}
{{- if not (regexMatch (printf "^ghcr[.]io/starci183/%s(:[A-Za-z0-9_.-]+)?@sha256:[a-f0-9]{64}$" $base) $ref) -}}
{{- fail (printf "images.%s requires the StarCi %s digest" $key $base) -}}
{{- end -}}
{{- $ref -}}
{{- else -}}
{{- $fallback := printf "%s/%s:%s" $ctx.Values.image.repositoryPrefix $key (default $ctx.Chart.AppVersion $ctx.Values.image.tag) -}}
{{- default $fallback (index $ctx.Values.images $key) -}}
{{- end -}}
{{- end -}}
{{/* What the cli image needs to run any command: the four databases and the object storage. The nightly prune and the cli Deployment read the same. */}}
{{- define "cli.env" -}}
- {name: NODE_ENV, value: "production"}
- {name: HOME, value: "/tmp"}
- {name: IDENTITY_DB_SCHEMA, value: "identity"}
- {name: COMMERCE_DB_SCHEMA, value: "commerce"}
- {name: CORE_DB_SCHEMA, value: "public"}
- {name: CAREER_DB_SCHEMA, value: "career"}
- {name: IDENTITY_DB_URL_FILE, value: "/run/app/db-app/IDENTITY_DB_URL"}
- {name: COMMERCE_DB_URL_FILE, value: "/run/app/db-app/COMMERCE_DB_URL"}
- {name: CORE_DB_URL_FILE, value: "/run/app/db-app/CORE_DB_URL"}
- {name: CAREER_DB_URL_FILE, value: "/run/app/db-app/CAREER_DB_URL"}
{{- range $k, $v := .Values.cli.env }}
- {name: {{ $k }}, value: {{ $v | quote }}}
{{- end }}
{{- range $file := .Values.cli.secretFiles }}
{{- range $k := $file.keys }}
- {name: {{ $k }}_FILE, value: /run/app/{{ $file.name }}/{{ $k }}}
{{- end }}
{{- end }}
{{- end -}}
{{- define "cli.mounts" -}}
- {name: tmp, mountPath: /tmp}
- {name: db-app, mountPath: /run/app/db-app, readOnly: true}
{{- range $file := .Values.cli.secretFiles }}
- {name: {{ $file.name }}, mountPath: /run/app/{{ $file.name }}, readOnly: true}
{{- end }}
{{- end -}}
{{- define "cli.volumes" -}}
- name: tmp
  emptyDir: {sizeLimit: 128Mi}
- name: db-app
  secret:
    secretName: db-app
    items:
      - {key: IDENTITY_DB_URL, path: IDENTITY_DB_URL}
      - {key: COMMERCE_DB_URL, path: COMMERCE_DB_URL}
      - {key: CORE_DB_URL, path: CORE_DB_URL}
      - {key: CAREER_DB_URL, path: CAREER_DB_URL}
{{- range $file := .Values.cli.secretFiles }}
- name: {{ $file.name }}
  secret:
    secretName: {{ $file.name }}
    items:
      {{- range $k := $file.keys }}
      - {key: {{ $k }}, path: {{ $k }}}
      {{- end }}
{{- end }}
{{- end -}}
