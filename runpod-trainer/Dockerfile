# RunPod Serverless：角色 LoRA 訓練 worker（kohya sd-scripts）
# 底模與輸出都在 Network Volume（anime-models）：
#   讀 /runpod-volume/models/checkpoints/<ckpt>，寫 /runpod-volume/models/loras/<name>.safetensors
# RunPod「Start from GitHub Repo」：Context Path 填 runpod-trainer，Dockerfile Path 填 Dockerfile
FROM pytorch/pytorch:2.5.1-cuda12.4-cudnn9-runtime
ENV DEBIAN_FRONTEND=noninteractive PIP_NO_CACHE_DIR=1 PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends git libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*
RUN git clone --depth 1 https://github.com/kohya-ss/sd-scripts /sd-scripts
WORKDIR /sd-scripts
RUN pip install -r requirements.txt && pip install bitsandbytes runpod
# 其他套件可能把 torch 升級，torchvision 要跟著換成對應版本（不然 torchvision::nms 會壞）
COPY fix_tv.py /fix_tv.py
RUN python /fix_tv.py
COPY handler.py /handler.py
CMD ["python", "-u", "/handler.py"]
