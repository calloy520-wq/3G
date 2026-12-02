# RunPod Serverless worker：官方 worker-comfyui＋分區外掛 ComfyUI Prompt Control（Attention Couple）
# 模型（wai.safetensors 等）放在 Network Volume，不打包進映像檔。
# RunPod「Start from GitHub Repo」：Context Path 填 runpod，Dockerfile Path 填 Dockerfile
FROM runpod/worker-comfyui:5.10.0-base
RUN comfy-node-install comfyui-prompt-control
