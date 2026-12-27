"""Local development entry point used by npm run dev."""

import os

import uvicorn

if __name__ == "__main__":
    os.environ["TWIGGY_WARM_DB"] = "1"
    uvicorn.run(
        "app.main:app",
        host="127.0.0.1",
        port=int(os.getenv("TWIGGY_DEV_PORT", "8000")),
        reload=True,
        reload_dirs=["app", "scripts"],
    )
