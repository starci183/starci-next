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
