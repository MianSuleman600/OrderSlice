INSERT INTO storage.buckets (id,name,public) VALUES ('private-docs','private-docs',false) ON CONFLICT (id) DO UPDATE SET public=false;
