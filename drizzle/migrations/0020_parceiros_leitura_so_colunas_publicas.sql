REVOKE ALL ON public.parceiros FROM PUBLIC, anon, authenticated;
GRANT SELECT (slug, nome, tipo, franquia_gratuita) ON public.parceiros TO anon, authenticated;