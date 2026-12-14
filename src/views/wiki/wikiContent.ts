export type WikiLink = {
  label: string
  href: string
  external?: boolean
}

export type WikiTable = {
  columns: string[]
  rows: string[][]
}

export type WikiSection = {
  id?: string
  steps?: string[]
  example?: string
  expected?: string
  title: string
  paragraphs?: string[]
  items?: string[]
  note?: string
  links?: WikiLink[]
  table?: WikiTable
}

export type WikiChapter = {
  id: string
  title: string
  summary: string
  sections: WikiSection[]
}

export const wikiChapters: WikiChapter[] = [
  {
    id: 'introduction',
    title: 'Wristo Studio 是什么',
    summary: '了解 Studio 的用途、设计流程和这份 Wiki 的阅读方式。',
    sections: [
      {
        title: '可视化 Garmin 表盘制作工具',
        paragraphs: [
          'Wristo Studio 是面向 Garmin 表盘设计的可视化编辑器。你可以在浏览器中创建项目、放置元素、绑定设备数据、预览效果，并构建用于测试或发布的表盘文件。',
          'Studio 适合先完成视觉和数据编排，再通过构建流程生成 Garmin 应用。设计项目仍应保留在 Studio 中，方便后续适配设备、修复问题和发布更新。'
        ]
      },
      {
        title: '推荐工作流',
        items: [
          '选择目标设备并创建项目。',
          '先确定时间、日期和主要信息层级，再添加装饰。',
          '绑定 Garmin 数据并检查空值、长值和极端值。',
          '保存项目，构建 PRG，在模拟器或真机上测试。',
          '确认功耗、可读性和设备兼容性后准备 Connect IQ 发布资料。'
        ],
        note: '浏览器预览只能用于设计检查，不能替代 Garmin 模拟器或真机测试。'
      }
    ]
  },
  {
    id: 'getting-started',
    title: '快速开始：制作第一个表盘',
    summary: '从一个空白项目开始，添加时间、日期和电量，再保存并重新打开。',
    sections: [
      {
        id: 'create-project',
        title: '1. 创建项目',
        steps: [
          '登录后打开 My Designs（我的设计），点击 New Project（新建项目）。',
          '填写项目名称，例如 Daily 01；选择 App Language（应用语言），它用于表盘内容，不是网站界面语言。',
          '点击设备卡片选择自己的 Garmin 型号，核对分辨率，再点击确定进入编辑器。已有 WRT 文件时可在这个对话框中通过 Import（导入）创建项目。'
        ],
        expected: '进入编辑器，画布尺寸对应选择的设备。',
        links: [
          {
            label: '打开 My Designs · 需登录',
            href: '/designs'
          }
        ]
      },
      {
        id: 'first-watch-face',
        title: '2. 添加时间、日期和电量',
        steps: [
          '打开 Insert（插入）→ Time（时间）→ hour:minute（时:分），将时间放在画布中央偏上。',
          '在同一个 Time 菜单选择 month day（月日），把日期放在时间下方。',
          '打开 Insert（插入）→ Indicator（指示器）→ Battery Level（电量），把电量放在下方空白区域。',
          '逐个选中元素，在右侧设置中调整位置、字号和颜色；通过图层列表重新选择被遮挡的对象。'
        ],
        example: '454 × 454 画布：时间可以先用默认 96 号；日期至少 30 号，数据推荐 36 号、图标推荐 30 号。其他分辨率按比例调整，先调整间距再考虑缩小字号。',
        expected: '画布包含独立的时间、日期、电量元素。它们来自动态元素，不是写死的文本或截图。'
      },
      {
        id: 'first-save',
        title: '3. 保存并确认项目可继续编辑',
        steps: [
          '点击顶部 Save（保存），等到保存成功提示。',
          '通过 My Designs 返回项目列表，找到刚才的项目并重新打开。',
          '核对时间、日期、电量的位置与设置；需要安装到手表时继续阅读“保存、构建与导出”和“PRG 安装与真机测试”。'
        ],
        expected: '重新打开后，元素仍可单独选择与修改。',
        note: '浏览器中的数据用于预览，不等于手表当前的真实数据。'
      }
    ]
  },
  {
    id: 'codex',
    title: '用 Codex 制作表盘',
    summary: '安装公开技能 wristo-watchface，用文字或参考图生成可编辑的 WRT，再导入 Studio。生成时需要允许 Codex 访问 api.wristo.io。',
    sections: [
      {
        id: 'codex-starter',
        title: '下载体验包，试试导入示例',
        steps: [
          '下载并解压 Wristo 体验包。打开包含 Ember.wrt、preview.png 和 wristo-watchface.zip 的文件夹，保留内层 ZIP 和 WRT 文件。',
          '在 Studio 打开「我的设计」→「新建项目」，关闭 AI 生成开关，在「导入已有设计」中点击「选择 .wrt 文件」。',
          '选择 Ember.wrt，填写项目名称，点击「创建并导入」。选中时间图层，试着修改数字颜色并保存。'
        ],
        links: [{ label: '下载 Wristo 体验包（ZIP，约 432 KB）', href: '/downloads/Wristo-Starter.zip' }],
        note: '只想体验编辑功能？完成这一步即可，不需要安装 Codex 或 Python。'
      },
      {
        id: 'codex-install',
        title: '在 Windows 或 macOS 安装技能',
        steps: [
          '下载桌面应用，登录可以使用 Codex 的账号。安装 Python 3.9 或更高版本，已有合适版本可跳过。Windows 安装器如显示 Add Python to PATH，请勾选。',
          '在 Codex 中打开包含 Ember.wrt 的本地文件夹，将下面的文字复制到对话中。安装时无需提供 OpenAI API Key。',
          '检查结果应显示示例含 6 个图层。新开对话，在技能列表中查找 wristo-watchface，未显示时重启应用。'
        ],
        example: '请检查当前目录的 wristo-watchface.zip 和其中的脚本，确认 Python 版本至少为 3.9。将包内的 wristo-watchface 文件夹安装到当前用户的 .agents/skills 目录。如果已有同名技能，请先停止并提示我。用安装后的 scripts/wrt.py 运行 --help 和 validate Ember.wrt，只做本地验证，不上传文件。',
        links: [
          { label: '下载 Codex 桌面应用', href: 'https://developers.openai.com/codex/app/' },
          { label: '下载 Python', href: 'https://www.python.org/downloads/' },
          { label: 'OpenAI 技能安装说明', href: 'https://developers.openai.com/codex/skills/' }
        ]
      },
      {
        id: 'codex-demo',
        title: '验证安装，生成第一份 WRT',
        paragraphs: ['安装后在 Codex 新开对话。复制下面的提示词，在线编译随包的 Ember 示例。无需 Wristo 源码或单独的 OpenAI API 密钥。'],
        example: '使用 $wristo-watchface，在当前项目新建一个输出目录。请把尚不存在的目录绝对路径传给安装目录下的 scripts/wrt.py demo 命令，只发送随包示例设计，不上传我的图片。检查生成的 design.wrt 并显示 preview.png。',
        expected: '输出目录中有 design.wrt、preview.png、scene.json 和 validation.json。示例有 6 个图层。'
      },
      {
        id: 'codex-generate',
        title: '用提示词生成 WRT',
        paragraphs: ['新建或打开本地项目，描述想要的 454 × 454 圆形表盘。可指定配色、时间位置、数据和指针。字体和组件以本次获取的目录为准。'],
        example: '使用 $wristo-watchface 设计一个黑底橙色的运动表盘。时间居中，日期在上方，下方显示步数、心率和电量。请保留可编辑的动态组件，生成并验证 WRT，给我预览图和文件路径。',
        items: [
          '参考图片：附上有权使用的图片，说明「请在本地分析图片布局，优先匹配已有字体，把时间、日期和数据做成动态组件，不上传原图」。',
          '继续修改：告诉 Codex「基于上次的 scene.json，把时间改成冰蓝色，保留原版并另存一份」。',
          '检查预览：让 Codex 对比长短数字与标签的间距。若编译器不支持所需分组，可在 Studio 中选中电量数值与单位创建水平分组。'
        ],
        note: '编译时会向 Wristo 发送设计 JSON。只有同意上传指定素材时才使用 --image。请勿提供密码或密钥。'
      },
      {
        id: 'codex-import',
        title: '把生成的 design.wrt 导入 Studio',
        steps: [
          '登录 Studio，打开「我的设计」→「新建项目」，关闭 AI 生成开关。',
          '在「导入已有设计」中选择刚生成的 design.wrt，填写项目名称，点击「创建并导入」。',
          '在图层中选中时间修改颜色，检查日期和数据绑定，切换亮屏与息屏。保存后重新打开项目。'
        ],
        note: '本地生成不会自动创建在线项目。保留 scene.json，方便下次告诉 Codex 要改哪里。'
      },
      {
        id: 'codex-update',
        title: '更新已安装的技能',
        paragraphs: ['已安装 wristo-watchface 的用户只需下载技能包。将 ZIP 放进当前项目文件夹，复制下方提示词给 Codex。更新后新开对话使用。'],
        links: [{ label: '下载最新版 wristo-watchface.zip', href: '/downloads/wristo-watchface.zip' }],
        example: '请检查当前目录的 wristo-watchface.zip，找到已安装的同名技能，先备份到技能目录之外，再用新版替换，保留已有表盘。使用新版脚本在新目录获取官方规则和组件目录，用自带的 example.json 在线编译并验证 WRT。只发送示例设计，不上传个人图片。如需联网权限请向我申请。失败时请显示具体步骤、原始错误类型和 HTTP 状态码。'
      },
      {
        id: 'codex-manual',
        title: '手动安装或检查目录',
        paragraphs: ['也可以手动解压内层 wristo-watchface.zip，将其中的 wristo-watchface 文件夹放入对应目录。缺少目录时可自行创建。'],
        items: [
          'Windows：在文件资源管理器地址栏输入 %USERPROFILE%\\.agents\\skills。',
          'macOS：在访达按 Command + Shift + G，输入 ~/.agents/skills。'
        ],
        expected: '打开 skills 里的 wristo-watchface 文件夹就能看到 SKILL.md、example.json 和 scripts。若有两层同名文件夹，请移出内层文件夹。'
      },
      {
        id: 'codex-errors',
        title: '遇到编译错误怎么办？',
        items: [
          '获取规则失败：请让 Codex 显示原始错误。检查联网权限、DNS 和 Python 证书。遇到编码错误时请更新技能，在新目录重试。',
          '404：检查接口地址。503：服务暂时不可用，请稍后重试。',
          '409：生成规则已变化，请让 Codex 在新目录重新获取规则并生成。',
          '422：请让 Codex 按组件目录检查设计参数和图片。图片仅支持 PNG 或 JPEG，单边最多 2048 像素，文件不超过 5 MiB。',
          '429：编译服务繁忙，请稍后重试。'
        ]
      }
    ]
  },
  {
    id: 'workspace',
    title: '编辑器工作区',
    summary: '认识顶部操作区、图层区、画布、属性面板和预览区域。',
    sections: [
      {
        title: '工作区分工',
        table: {
          columns: ['区域', '用途'],
          rows: [
            ['顶部工具栏', '保存、构建、导入导出、视图和项目级操作。'],
            ['左侧元素与图层区', '添加元素、选择图层、调整前后顺序、隐藏或锁定对象。'],
            ['中央画布', '直接选择、移动、缩放和查看表盘内容。'],
            ['右侧属性面板', '编辑选中对象的位置、尺寸、颜色、字体、数据和可见性。'],
            ['预览与状态区域', '检查画布缩放、设备边界以及当前设计状态。']
          ]
        }
      },
      {
        title: '高效编辑顺序',
        items: ['从图层列表确认当前选择，再到属性面板精确修改。', '先完成结构和信息层级，再处理颜色、纹理和装饰细节。', '大改前保存版本；构建前再保存一次，避免导出旧状态。']
      }
    ]
  },
  {
    id: 'elements',
    title: '元素类型与用途',
    summary: '选择正确的元素类型，建立时间、数据、状态和装饰层级。',
    sections: [
      {
        title: '信息与数据元素',
        items: [
          'Time：时间与日期，是大多数表盘的主要信息。',
          'Texts：普通、滚动、倾斜或环形文字，适合标签和排版。',
          'Metric：把图标、数据和标签组合为稳定的信息块。',
          'Status 与 Indicator：用于电量、Move Bar、蓝牙、勿扰、闹钟和通知状态。',
          'Weather：用于天气、月相和风向等环境信息。'
        ]
      },
      {
        title: '视觉与图表元素',
        items: [
          'Decoration 与 Images：建立背景、纹理和装饰层。',
          'Shape：矩形、圆形和线条，可用于分区、底板和视觉引导。',
          'Dials 与 Hands：构建刻度、数字环、中心盖和模拟指针。',
          'Goal：显示目标进度条、弧形进度和分段进度。',
          'Chart：使用柱状图或折线图表达趋势数据。'
        ],
        note: '先用最少元素完成信息结构。每增加一个元素，都要确认它是否改善识别、层级或操作反馈。'
      }
    ]
  },
  {
    id: 'canvas-and-layers',
    title: '图层、选择、对齐与画布操作',
    summary: '掌握对象选择、层级管理、精确移动和常用画布操作。',
    sections: [
      {
        title: '图层管理',
        items: [
          '图层列表中的顺序决定对象的遮挡关系；背景通常位于底层。',
          '隐藏图层用于临时排除干扰，不等同于运行时可见性条件。',
          '锁定已经完成的背景或装饰，避免框选和拖动时误操作。',
          '为复杂项目使用清晰的图层名称，并及时删除临时对象。'
        ]
      },
      {
        title: '选择、移动与对齐',
        items: [
          '点击画布对象或图层行进行选择；按 Shift 点击可调整多选。',
          '拖动空白画布进行框选，点击空白区域清空当前选择。',
          '用方向键进行小幅移动，用属性面板输入精确坐标。',
          '多选对象后使用左、右、水平居中、顶部、底部或垂直居中对齐。',
          '移动前先确认对象是否锁定，以及当前选择是否包含不应移动的图层。'
        ]
      }
    ]
  },
  {
    id: 'data-and-tokens',
    title: 'Garmin 数据字段与 Tokens',
    summary: '把步数、心率、电量、天气等动态数据绑定到表盘元素。',
    sections: [
      {
        title: '添加步数数据',
        steps: [
          '在编辑器打开 Insert（插入）→ Data Field（数据字段）→ Steps（步数）。',
          '选中刚添加的元素，在右侧调整图标、数据的样式与位置，再移动到需要的信息区域。',
          '在画布中检查数据和图标的间距；保存后构建到目标设备，确认真实步数显示。'
        ],
        expected: '得到一个动态步数信息块，而不是固定数字。',
        paragraphs: ['Token 是 Studio 中引用 Garmin 时间、健康、运动、设备和环境数据的标识。选择数据时应同时考虑返回类型、刷新频率、缺失状态和显示长度。'],
        items: [
          '步数和距离可能变长，要为高位数预留宽度。',
          '心率、天气或定位数据可能暂时不可用，要检查占位状态。',
          '电量适合结合文字、图标、进度条或颜色状态表达。',
          '同一数据不要在多个区域重复展示，除非有明确的信息层级理由。'
        ]
      },
      {
        title: 'Token 参考与试算',
        paragraphs: ['完整 Token 列表、分类、格式化示例和动态图片表达式统一维护在 Tokens 专页。'],
        links: [{ label: '打开 Tokens 参考 · 无需登录', href: '/tokens' }]
      }
    ]
  },
  {
    id: 'expressions',
    title: '文本模板、表达式与可见性',
    summary: '组合静态文本与动态数据，并用表达式控制格式和显示条件。',
    sections: [
      {
        title: '文本模板',
        paragraphs: ['文本模板用于把固定文字与动态 Token 组合在一个文本元素中。只有需要动态数据时才插入变量；普通说明文字应保持为静态内容。'],
        items: ['使用 Token 选择器插入变量，避免手工输入错误标识。', '在预览上下文中测试短值、长值、零值和缺失值。', '使用格式化功能处理小数、补零、单位或其他展示规则。']
      },
      {
        id: 'visibility-example',
        title: '示例：低电量时显示一个对象',
        steps: [
          '选中要控制的文字或图标，在右侧找到可见性表达式设置并开启。',
          '输入 (ds3) <= 20，再点击该设置中的 Save（保存）。',
          '用表达式下方的预览控件分别测试电量 15 和 80，检查对象显示与隐藏。',
          '检查数据不可用时的默认可见选项，再保存整个项目。'
        ],
        example: '(ds3) <= 20',
        expected: '当电量数据可用且不高于 20 时显示，较高时隐藏。',
        note: '这个示例使用 Studio 的表达式语法。不要直接粘贴其他平台的 Token 或表达式。'
      }
    ]
  },
  {
    id: 'fonts-and-assets',
    title: '字体、位图字体、图标与图片',
    summary: '管理视觉素材，在清晰度、风格一致性和包体大小之间取得平衡。',
    sections: [
      {
        title: '字体',
        items: [
          '时间数字优先选择清晰且字宽稳定的字体。',
          '用 00:00、01:11、10:24、12:58、23:59 检查数字宽度和对齐。',
          '普通字体、位图字体和系统字体各有适用场景；发布前确认目标设备显示正常。',
          '同一表盘尽量控制字体族和字重数量，减少风格冲突与资源占用。'
        ]
      },
      {
        title: '图标与图片',
        items: [
          '图标要与数据含义一致，并保持尺寸、线条粗细和视觉重量统一。',
          '背景图片不要影响时间和关键数据的对比度。',
          '透明图片应检查边缘、缩放和透明区域，不要仅看原始大图。',
          '删除未使用素材，并确认字体、图标和图片拥有可发布授权。'
        ]
      }
    ]
  },
  {
    id: 'app-properties',
    title: 'App Properties 与用户设置',
    summary: '为用户提供颜色、数据、显示方式等可配置选项。',
    sections: [
      {
        title: '适合开放的设置',
        items: ['主题色、强调色或背景样式。', '十二或二十四小时制、单位和日期格式。', '某个信息位显示步数、心率、电量或其他数据。', '秒针、装饰、标签等非必要元素的显示开关。']
      },
      {
        title: '设计原则',
        items: [
          '为每个属性提供可用的默认值。',
          '名称和选项要让普通用户理解，不暴露内部 Token 或实现细节。',
          '每种组合都要有合理布局，尤其检查长文本与互斥可见性。',
          '设置数量应服务真实需求；过多选项会增加测试和维护成本。'
        ]
      }
    ]
  },
  {
    id: 'device-preview',
    title: '设备适配、预览与省电设计',
    summary: '检查屏幕形状、可读性、动态值和低功耗场景。',
    sections: [
      {
        title: '设备与版式检查',
        items: [
          '以目标设备的实际分辨率和屏幕形状为准，不要只按浏览器窗口判断。',
          '圆形屏幕的四角不可用，重要内容需要留在安全区域。',
          '切换相近尺寸设备时检查裁切、比例、文字宽度和触边问题。',
          '预览低值、高值、缺失值和本地化后的长文本。'
        ]
      },
      {
        title: '功耗与可读性',
        items: [
          '仅让真正需要实时变化的元素高频更新。',
          '减少不必要的动画、大面积刷新和复杂透明叠加。',
          'AOD 或低功耗布局应降低亮度和像素占用，并保留核心时间信息。',
          '最终以 Garmin 模拟器、电量观察和真机行为为准。'
        ]
      }
    ]
  },
  {
    id: 'save-build-export',
    title: '保存、构建与导出',
    summary: '保存源项目、备份 WRT、构建 PRG 是不同的操作。',
    sections: [
      {
        id: 'file-formats',
        title: '先选对文件与操作',
        table: {
          columns: ['操作或格式', '用途', '不能替代什么'],
          rows: [
            ['Save（保存）', '保存当前项目，方便下次继续编辑', '不能代替独立文件备份'],
            ['WRT（File → Export）', '可编辑的设计素材包，用于导入和备份', '不能直接安装到手表'],
            ['PRG（Build）', '面向所选设备的应用文件，用于设备测试', '不能作为可编辑源项目'],
            ['PNG / GIF', '展示设计效果的图片或动图', '不能代替动态表盘'],
            ['IQ 发布包', '用于 Connect IQ 发布流程', '不能把 PRG 改扩展名得到']
          ]
        }
      },
      {
        id: 'wrt-backup',
        title: '导出 WRT 备份',
        steps: [
          '在编辑器点击 Save（保存），确认成功。',
          '打开 File（文件）→ Export（导出），等待打包进度完成和 .wrt 文件下载。',
          '保留原始文件名或加上日期、版本号；在新建项目对话框中导入这个文件，验证元素和素材可以重新编辑。'
        ],
        expected: '得到 .wrt 文件；通过 Studio 导入后可以继续修改设计。',
        note: '不要把 WRT 当作普通 ZIP 手动解压或修改扩展名。不要用唯一一份源文件测试转换。'
      },
      {
        id: 'wrt-import',
        title: '从 WRT 继续制作',
        steps: [
          '打开 My Designs → New Project，在对话框中点击 Import（导入）并选择 .wrt 文件。',
          '核对项目名称、应用语言和设备后确认，等待导入完成。',
          '逐项检查图层、字体、图片和动态数据，再保存为自己的项目。'
        ],
        note: '编辑器的 File → Import 也可导入 WRT。在已有项目中使用前，先保存并导出当前设计；如有替换确认，确认目标后再继续。'
      },
      {
        id: 'build-prg',
        title: '构建用于手表测试的 PRG',
        steps: [
          '确认编辑器所选设备就是要测试的手表型号，点击 File → Verify design 检查设计。',
          '点击顶部 Build（构建）。Studio 会先保存；保存失败时应先排除错误。',
          '在提交对话框中核对信息，点击 Build PRG，等待任务完成，避免重复提交。',
          '返回 My Designs，在对应项目中查看所选设备的 PRG 状态；成功后使用 PRG 下载入口获取文件。',
          '按安装指南把 PRG 安装到对应型号，再检查真实数据和显示效果。'
        ],
        expected: '构建状态显示成功，并有该设备的 PRG 可下载。',
        note: '构建成功只说明生成了文件；安装、传感器数据与功耗需要另外测试。',
        links: [
          {
            label: '阅读安装与测试步骤',
            href: '/wiki#install-prg'
          }
        ]
      }
    ]
  },
  {
    id: 'install-prg',
    title: 'PRG 安装与真机测试',
    summary: '把构建结果安装到目标 Garmin 设备，并完成基础真机验证。',
    sections: [
      {
        title: '安装准备',
        items: [
          '确认 PRG 是为当前手表型号构建的。',
          '使用支持数据传输的 USB 线连接手表。',
          '按系统和设备连接方式使用 Wristo PRG Installer 或 Garmin 文件目录。',
          '手动复制时只把解压后的 PRG 放入 GARMIN/APPS，不要复制 ZIP。'
        ],
        links: [{ label: '打开 PRG Installer 指南 · 需登录', href: '/prg-installer' }]
      },
      {
        title: '真机检查',
        items: [
          '安全断开设备，等待手表完成应用加载。',
          '检查时间、数据、颜色、字体、边缘裁切和交互设置。',
          '观察低功耗、睡眠、勿扰和断连等状态。',
          '记录设备型号、固件版本和复现步骤，便于定位设备特定问题。'
        ]
      }
    ]
  },
  {
    id: 'publishing',
    title: 'Connect IQ 发布清单',
    summary: '整理发布包、兼容设备、商店文案、截图和版本记录。',
    sections: [
      {
        title: '提交前',
        items: [
          '确认所有声明支持的设备都已完成模拟器检查，重点设备完成真机测试。',
          '检查应用名称、版本、权限、数据来源和用户设置。',
          '准备与当前版本一致的图标、商店截图和功能说明。',
          '清楚说明天气、定位、网络、传感器或第三方服务的依赖。'
        ]
      },
      {
        title: '发布与更新',
        items: [
          '保存发布包、Studio 源项目、素材来源和版本说明。',
          '小范围验证后再扩大设备支持，不要仅根据相同分辨率推断兼容。',
          '更新优先解决崩溃、数据错误、裁切、可读性和功耗问题。',
          '每次发布都重新核对商店截图和描述，避免展示旧版界面。'
        ],
        links: [
          {
            label: 'Garmin Connect IQ 开发者平台',
            href: 'https://apps.garmin.com/developer/dashboard',
            external: true
          }
        ]
      }
    ]
  },
  {
    id: 'troubleshooting',
    title: 'FAQ 与排错',
    summary: '先找到对应现象，再按步骤检查。每个问题都可以复制链接分享。',
    sections: [
      {
        id: 'faq-login',
        title: '为什么能看 Wiki，却不能打开编辑器？',
        paragraphs: ['Wiki & FAQ 无需登录。创建、保存和构建项目需要登录；素材或其他功能也可能受账号权限限制。'],
        steps: ['通过页面右上角账号入口登录，再重新打开目标项目。', '确认使用的是创建该项目的账号；若出现权限提示，记录提示文字后反馈。']
      },
      {
        id: 'faq-save',
        title: '保存失败，应该先做什么？',
        steps: [
          '保留当前编辑器页面，记录错误提示，检查网络和登录状态。',
          '若 File → Export 仍可用，先下载一份 WRT 备份，再处理登录或网络问题。',
          '重新保存，确认成功后再离开页面；不要把画布仍有内容当作已保存。'
        ]
      },
      {
        id: 'faq-wrt',
        title: 'WRT、PRG 和图片可以互相替代吗？',
        paragraphs: ['WRT 用于继续编辑；PRG 用于对应设备安装；PNG、GIF 只用于展示。不能通过改扩展名互相转换。只有图片时，需要重新添加时间、日期和数据元素，才能得到动态表盘。'],
        links: [
          {
            label: '查看格式与导入导出步骤',
            href: '/wiki#file-formats'
          }
        ]
      },
      {
        id: 'faq-import',
        title: 'WRT 导入失败或素材不完整怎么办？',
        steps: [
          '确认选择的是原始 .wrt 文件，且下载已完成，不要导入改名后的 ZIP 或 PRG。',
          '保留原文件，记录导入提示；若可以进入编辑器，检查图层列表及缺失字体、图片。',
          '反馈时提供文件来源、错误文字和复现步骤。未经核对，不要用异常导入的结果覆盖唯一备份。'
        ]
      },
      {
        id: 'faq-select',
        title: '为什么对象选不中、移动不了或看不见？',
        steps: [
          '在图层列表中直接选择对象，检查锁定与隐藏状态。',
          '检查是否被其他图层遮挡，以及是否选中了多个对象。',
          '如果设置了可见性表达式，检查预览数据和条件结果；编辑器隐藏与运行时条件是不同设置。'
        ]
      },
      {
        id: 'faq-font',
        title: '文字被截断或出现方框怎么办？',
        steps: [
          '选中文字，检查字号、位置和可用宽度，用最长可能的内容检查布局。',
          '如果缺字，换成包含相应数字、字母或中文字符的字体；只有数字的位图字体不能显示任意文字。',
          '日期还要检查应用语言与字体字符覆盖。在目标设备上再次验证。'
        ],
        note: '454 × 454 画布优先保留日期至少 30 号、数据 36 号的可读性，先调整位置与间距。'
      },
      {
        id: 'faq-data',
        title: '数据为空，或预览与手表数值不同？',
        steps: [
          '确认添加的是动态数据元素，并核对选择的数据类型或 Token。',
          '浏览器预览使用模拟数据；手表依赖设备支持、数据权限、传感器和同步状态。',
          '分别测试零值、较大值和缺失值；天气、心率等暂时不可用时，检查显示是否合理。'
        ],
        links: [
          {
            label: '阅读数据绑定说明',
            href: '/wiki#data-and-tokens'
          }
        ]
      },
      {
        id: 'faq-visibility',
        title: '可见性条件为什么没有生效？',
        steps: [
          '选中对象，在可见性设置中确认开关已开启，表达式已保存且没有错误提示。',
          '先用简单条件测试，再通过预览控件改变引用的数据，检查条件两侧的效果。',
          '核对数据不可用时的默认可见设置；同时检查图层隐藏与所属布局状态。'
        ],
        links: [
          {
            label: '查看低电量条件示例',
            href: '/wiki#visibility-example'
          }
        ]
      },
      {
        id: 'faq-build',
        title: '构建失败或一直在排队怎么办？',
        steps: [
          '先查看当前任务状态和错误信息，不要连续点击 Build。',
          '确认项目已保存、目标设备已选择，使用 File → Verify design 检查设计。',
          '失败后记录任务信息、设备型号和错误文字；修正明确指出的问题后再构建。',
          '持续排队或失败且没有可操作提示时，通过编辑器 Help → Send Feedback 反馈。'
        ]
      },
      {
        id: 'faq-install',
        title: 'PRG 安装后没有出现，或手表无法识别？',
        steps: [
          '核对 PRG 的构建设备与手表型号完全匹配，不要仅按分辨率判断。',
          '若下载的是压缩包，先取出 .prg；按安装指南使用 Installer 或设备支持的文件传输方式。',
          '使用支持数据传输的 USB 线，按指南处理连接权限，安全断开设备后再检查表盘列表。'
        ],
        links: [
          {
            label: 'PRG Installer 详细指南 · 需登录',
            href: '/prg-installer'
          }
        ]
      },
      {
        id: 'faq-device',
        title: '同样分辨率的手表可以共用一个 PRG 吗？',
        paragraphs: ['不要假定可以。不同型号可能具有不同的能力、内存或运行环境。为实际目标设备构建，并在该设备上检查字体、数据和屏幕边缘。']
      },
      {
        id: 'faq-battery',
        title: '装到手表后耗电偏高，怎么排查？',
        steps: [
          '先减少秒级变化、动画和复杂叠加，保留时间与必要数据，比较同一设备的表现。',
          '检查低功耗或 AOD 场景的显示；不要用浏览器预览推断实际续航。',
          '记录设备、固件、设计版本和相近使用条件下的耗电情况，再逐项恢复元素定位原因。'
        ]
      }
    ]
  },
  {
    id: 'shortcuts',
    title: '键盘与鼠标快捷键',
    summary: '使用选择、移动、编辑和面板快捷键加快高频操作。',
    sections: [
      {
        title: '鼠标与画布',
        table: {
          columns: ['操作', '结果'],
          rows: [
            ['点击对象', '选择对象。'],
            ['Shift + 点击对象', '将对象加入选区或从选区移除。'],
            ['点击图层行', '选择对应图层和画布对象。'],
            ['点击空白画布', '清空当前选择。'],
            ['拖动空白画布区域', '框选范围内对象。'],
            ['拖动选中对象', '移动选中对象。'],
            ['拖动角控制点', '按比例缩放支持缩放的对象。'],
            ['Ctrl + 滚轮', '放大或缩小画布。'],
            ['双击标尺', '添加水平或垂直参考线。']
          ]
        }
      },
      {
        title: '键盘',
        table: {
          columns: ['快捷键', '结果'],
          rows: [
            ['方向键', '将选中对象移动 1 px。'],
            ['Shift + 方向键', '将选中对象移动 2 px。'],
            ['Delete / Backspace', '删除选中且未锁定的对象。'],
            ['Cmd/Ctrl + C', '复制选中对象。'],
            ['Cmd/Ctrl + V', '粘贴已复制对象。'],
            ['Cmd/Ctrl + Z', '撤销。'],
            ['Shift + Cmd/Ctrl + Z 或 Cmd/Ctrl + Y', '重做。'],
            ['Shift + = / Shift + -', '将选中字体大小增加或减少 1 px。'],
            ['Cmd/Ctrl + ,', '打开 App Properties。'],
            ['Cmd/Ctrl + .', '打开设计详情。']
          ]
        },
        note: '在文本输入框或其他编辑控件中，部分按键会优先用于输入。请先确认焦点位于画布，再执行对象快捷键。'
      }
    ]
  }
]
