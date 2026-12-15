{{- define "app.ref" -}}
{{- $ctx := index . 0 -}}{{- $key := index . 1 -}}
{{- $fallback := printf "%s/%s:%s" $ctx.Values.image.repositoryPrefix $key (default $ctx.Chart.AppVersion $ctx.Values.image.tag) -}}
{{- default $fallback (index $ctx.Values.images $key) -}}
{{- end -}}
