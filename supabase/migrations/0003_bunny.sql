-- Bunny Stream como proveedor de video (provider_id = '<libraryId>/<videoGuid>').
alter type video_provider add value if not exists 'bunny';
