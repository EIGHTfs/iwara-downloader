// 内核与产品的「声明式装配」契约：产品 manifest 声明 tab / 设置分区 / 品牌等，内核按声明挂载。
// 内核不认识任何产品语义；产品差异一律通过 manifest 声明（brand / tabs / settings / hooks）。

export interface BrandDecl {
  /** 品牌前缀（storage key 等用它拼） */
  prefix: string;
  title?: string;
  logo?: string;
  /** 主题存储键；缺省 = `${prefix}-theme` */
  themeKey?: string;
}

export interface KernelContext {
  api: (path: string, method?: string, body?: any) => Promise<any>;
  toast: (msg: string, kind?: "ok" | "err") => void;
  brand: BrandDecl;
}

export interface TabDecl {
  id: string;
  label: string;
  /** 面板 HTML 模板（内核注入 #panel-<id>；产品提供） */
  html?: string;
  /** 挂载该 tab 的行为（绑定事件）；可返回 Promise */
  mount?: (ctx: KernelContext) => void | Promise<void>;
}

export interface SettingsSectionDecl {
  id: string;
  title: string;
  /** 分区 HTML（卡片块，内核按序注入 #panel-settings；产品提供） */
  html?: string;
  /** 挂载该设置分区的行为（绑定事件 / 回填） */
  mount?: (ctx: KernelContext) => void | Promise<void>;
}

export interface ProductManifest {
  id: string;
  brand: BrandDecl;
  tabs: TabDecl[];
  settings: { sections: SettingsSectionDecl[] };
  /** 所有 tab / 设置分区挂载完之后调用（产品后置初始化：加载数据、恢复缓存、时钟…） */
  afterInit?: (ctx: KernelContext) => void | Promise<void>;
}
