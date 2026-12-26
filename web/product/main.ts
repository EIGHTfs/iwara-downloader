// iwara 前端入口：boot(manifest)（内核统一初始化 + 按 manifest 挂载）。
import { boot } from "../shared/src/index.ts";
import { manifest } from "./manifest.ts";

boot(manifest);
