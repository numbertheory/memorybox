package config

import (
	"os"
	"strconv"
)

type Config struct {
	Port        string
	DatabaseURL string
	StorageDir  string
	MaxUploadMB int64
	CORSOrigin  string
}

func Load() Config {
	maxUploadMB := int64(50)
	if v := os.Getenv("MAX_UPLOAD_MB"); v != "" {
		if parsed, err := strconv.ParseInt(v, 10, 64); err == nil && parsed > 0 {
			maxUploadMB = parsed
		}
	}

	return Config{
		Port:        getEnv("PORT", "8080"),
		DatabaseURL: getEnv("DATABASE_URL", "postgres://memorybox:memorybox@localhost:5432/memorybox?sslmode=disable"),
		StorageDir:  getEnv("STORAGE_DIR", "./data/photos"),
		MaxUploadMB: maxUploadMB,
		CORSOrigin:  getEnv("CORS_ORIGIN", "*"),
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
