import { Link } from '../../lib/i18n/router';
import { LEGAL_INFO as I } from '../../lib/content/legal/legalInfo';
import { openCookieSettings } from '../../lib/analytics/consent';
import F from './LegalFill';

// 四个法律页面（简体中文）。每个页面：标题、导语、章节（目录锚点）。
// 企业信息来自 lib/content/legal/legalInfo.js（<F k="…" />）。

const Mail = () => <a href={`mailto:${I.email}`}>{I.email}</a>;

// ------------------------------------------------------------------------------------------------ 法律声明
const mentions = {
  slug: 'mentions-legales',
  title: '法律声明',
  intro: '根据法国 2004 年 6 月 21 日关于数字经济信任的第 2004-575 号法律第 6 条，现公布 mimiarte.com 网站的发布者及托管服务商信息。',
  sections: [
    {
      id: 'editeur', title: '网站发布者',
      body: (
        <dl className="legal__card">
          <div><dt>商业名称</dt><dd>{I.tradeName}</dd></div>
          <div><dt>网站名称</dt><dd>{I.siteName}</dd></div>
          <div><dt>经营者</dt><dd><F k="ownerName" />，{I.legalForm}</dd></div>
          <div><dt>SIRET 编号</dt><dd><F k="siret" /></dd></div>
          <div><dt>注册登记</dt><dd>已在法国国家企业登记册（RNE）登记，SIREN 编号 924 291 800，登记日期 20/11/2023</dd></div>
          <div><dt>地址</dt><dd><F k="address" /></dd></div>
          <div><dt>电子邮箱</dt><dd><Mail /></dd></div>
          {I.phone && <div><dt>电话</dt><dd>{I.phone}</dd></div>}
          <div><dt>增值税（TVA）</dt><dd>{I.vatNotice}（即：根据法国《税法通典》（CGI）第 293 B 条，不适用增值税）</dd></div>
        </dl>
      ),
    },
    {
      id: 'publication', title: '出版负责人',
      body: <p><F k="publicationDirector" />。</p>,
    },
    {
      id: 'hebergeur', title: '托管服务商',
      body: (
        <dl className="legal__card">
          <div><dt>公司</dt><dd><F k="host.name" /></dd></div>
          <div><dt>地址</dt><dd><F k="host.address" /></dd></div>
          {I.host.phone && (<div><dt>电话</dt><dd><F k="host.phone" /></dd></div>)}
        </dl>
      ),
    },
    {
      id: 'propriete', title: '知识产权',
      body: (
        <>
          <p>
            本网站展示的作品及其标题、文字、{I.brand} 标志、视觉识别体系以及全部内容均归发布者所有。作品由 {I.brand}
            借助包括人工智能在内的数字创作工具创作，随后经过挑选、再加工并为印刷做好准备。
          </p>
          <p>
            未经事先书面许可，禁止以任何方式全部或部分复制、展示、改编或传播（法国《知识产权法典》第 L122-4 条和第
            L335-2 条）。购买一件印刷品并不转让作品的任何复制权或使用权。
          </p>
        </>
      ),
    },
    {
      id: 'mediation', title: '消费调解',
      body: (
        <p>
          如与我们的客户服务部门发生的争议未能解决，您可免费求助于消费调解员：<F k="mediator.name" />，
          <F k="mediator.address" />，<F k="mediator.website" />。
          具体程序详见我们的<Link to="/legal/cgv#reclamations">销售条款</Link>。
        </p>
      ),
    },
    {
      id: 'donnees', title: '个人数据与 Cookie',
      body: (
        <p>
          我们在<Link to="/legal/confidentialite">隐私政策</Link>中说明您的数据的处理方式，并在
          <Link to="/legal/cookies">Cookie 政策</Link>中说明 Cookie 的使用。
        </p>
      ),
    },
  ],
};

// ------------------------------------------------------------------------------------------------ 销售条款
const cgv = {
  slug: 'cgv',
  title: '销售条款',
  intro: `本条款适用于 ${I.brand} 与任何以消费者身份行事的自然人之间在 mimiarte.com 网站上达成的艺术印刷品及画布作品的销售。`,
  sections: [
    {
      id: 'vendeur', title: '1. 卖方',
      body: (
        <p>
          本网站由 <F k="ownerName" />（{I.legalForm}）以商业名称 {I.tradeName} 发布，SIRET 编号 <F k="siret" />，
          地址：<F k="address" />。联系方式：<Mail />。完整信息载于
          <Link to="/legal/mentions-legales">法律声明</Link>。
        </p>
      ),
    },
    {
      id: 'application', title: '2. 适用范围',
      body: (
        <p>
          本条款适用于在本网站下达的所有订单。客户在付款前勾选“我接受销售条款”复选框，即表示其已阅读并接受本条款。
          适用的条款为下单之日有效的版本；可从本页面下载或打印。
        </p>
      ),
    },
    {
      id: 'oeuvres', title: '3. 作品',
      body: (
        <>
          <p>
            {I.brand} 销售原创数字作品的复制品，于下单时逐件单独印刷：“装框艺术印刷品”（哑光艺术纸、木质画框、
            保护性有机玻璃，视尺寸可选配卡纸）以及“画布”（绷于内框或装框）。作品由 {I.brand} 借助包括人工智能在内的
            数字创作工具创作。
          </p>
          <p>
            主要特征（材质、以厘米计的尺寸、画框、卡纸）标示于每件作品的详情页，并在购物车中再次列明。屏幕上显示的颜色
            可能因您的屏幕设置而与印刷品略有差异；场景展示图为模拟效果。
          </p>
        </>
      ),
    },
    {
      id: 'prix', title: '4. 价格',
      body: (
        <p>
          价格以欧元标示，含全部税费。{I.vatNotice}（即：根据法国《税法通典》第 293 B 条，不适用增值税）。
          寄往可配送国家免运费。适用价格为确认订单时所显示的价格；该价格在付款前于订单摘要中重新计算并确认。
        </p>
      ),
    },
    {
      id: 'commande', title: '5. 订单',
      body: (
        <>
          <p>客户可在注册或不注册账户的情况下下单。下单流程如下：</p>
          <ol>
            <li>选择作品及其选项，加入购物车；</li>
            <li>核对购物车及订单摘要；</li>
            <li>填写或确认联系信息（电子邮箱、姓名、供快递员使用的电话）及收货地址；</li>
            <li>接受本销售条款；</li>
            <li>安全付款，付款即视为最终确认订单。</li>
          </ol>
          <p>
            在付款之前，客户可返回上一步并更正其信息。付款被接受后，将立即发送一封确认电子邮件，其中概述订单内容并附有
            跟踪链接。如存在先前争议或涉嫌欺诈，{I.brand} 保留拒绝订单的权利。
          </p>
          <p>
            对于金额等于或超过 120 欧元的订单，合同将保存十年，客户只需提出请求即可查阅（法国《消费法典》第 L213-1 条）。
          </p>
        </>
      ),
    },
    {
      id: 'paiement', title: '6. 付款',
      body: (
        <p>
          订单须在下单时付款。付款通过安全平台 Stripe，以银行卡（Visa、Mastercard）或电子钱包（Apple Pay、Google Pay）
          完成。银行数据直接在 Stripe 输入，绝不经过 {I.brand}。订单仅在付款被接受后方予确认。
        </p>
      ),
    },
    {
      id: 'livraison', title: '7. 制作与配送',
      body: (
        <>
          <p>
            每件作品均由我们位于欧盟境内的合作工坊按订单印刷和装框，然后直接寄送给客户。可配送国家及各国运费与时效：请参阅<Link to="/livraison">国际配送</Link>页面。
          </p>
          <p>
            参考时限：制作 {I.productionDelay}，发货后配送 {I.deliveryDelay}。无论如何，配送最迟于下单后三十天内完成
            （法国《消费法典》第 L216-1 条）。否则，客户在催告未果后，可依照第 L216-6 条和第 L216-7 条规定的条件解除合同并
            获得已付款项的退还。
          </p>
          <p>
            {I.deliveryDelay}的配送时限适用于欧盟和摩纳哥。欧盟以外地区的配送时限以“<Link to="/livraison">国际配送</Link>”页面上该国家标示的时限为准，并在付款前再次提示。目的国可能产生的关税、进口税及清关费用由收件人承担，不包含在价格和运费之内。
          </p>
          <p>
            发货时客户将收到电子邮件通知及物流跟踪号；亦可在订单跟踪页面查询进度。所提供的电话号码仅供承运人使用。
          </p>
          <p>
            灭失或损坏的风险自客户实际占有包裹时起转移给客户（第 L216-4 条）。我们建议您在快递员在场时检查包裹状况，
            如有损坏，请向承运人提出明确的保留意见，然后在 48 小时内附照片写信告知我们：作品将被重新印刷或退款。
          </p>
          <p>
            海外退货：无论配送至哪个国家，均适用相同流程（48小时内提供照片，随后重印或退款）。如包裹损坏或作品不符合约定，无论哪个国家，重印或退款均不向客户收取任何费用（法国《消费法典》第 L217-11 条）；如我们要求退回作品，将由我们提供运单标签。
          </p>
        </>
      ),
    },
    {
      id: 'retractation', title: '8. 撤回权',
      body: (
        <p>
          根据法国《消费法典》第 L221-28 条第 3 款，对于按照消费者的规格制作或明显个性化的商品的提供，不得行使撤回权。
          由于每件作品均按订单、根据客户所选的材质、尺寸和装饰逐件单独制作，撤回权不适用。此项排除不影响下文所述的
          法定保证。
        </p>
      ),
    },
    {
      id: 'garanties', title: '9. 法定保证',
      body: (
        <>
          <p>
            所有产品均享有法定符合性保证（法国《消费法典》第 L217-3 条及以下各条）和隐蔽瑕疵保证（法国《民法典》第 1641 条
            至第 1649 条）。
          </p>
          <div className="legal__box">
            <p>
              消费者自商品交付之日起享有两年期限，在出现不符合性缺陷时要求实施法定符合性保证。在此期限内，消费者仅须证明
              不符合性缺陷的存在，而无须证明其出现的日期。
            </p>
            <p>
              法定符合性保证使经营者负有义务，在适用情况下，提供维持商品符合性所必需的一切更新。
            </p>
            <p>
              法定符合性保证赋予消费者在提出请求后三十天内获得商品修理或更换的权利，且不产生费用，亦不给消费者造成重大不便。
              如商品在法定符合性保证范围内得到修理，消费者可享有原保证期延长六个月。
            </p>
            <p>
              在下列情况下，消费者可在保留商品的同时获得购买价格的减让，或在退还商品的前提下获得全额退款而终止合同：经营者
              拒绝修理或更换商品；商品的修理或更换在三十天期限之后进行；商品的修理或更换给消费者造成重大不便，特别是当消费者
              最终承担取回或移除不符合商品的费用，或承担已修理商品或替换商品的安装费用时；尽管卖方尝试使商品符合要求但未获
              成功，商品的不符合性仍然存在。
            </p>
            <p>
              当不符合性缺陷严重到足以使立即减价或立即解除合同具有正当性时，消费者亦有权获得商品减价或解除合同。此时，消费者
              无须事先要求修理或更换商品。如不符合性缺陷属轻微，消费者无权解除买卖。
            </p>
            <p>
              为修理或更换商品而停用商品的任何期间，均中止剩余的保证期，直至修复后的商品交付为止。
            </p>
            <p>
              上述权利源于法国《消费法典》第 L217-1 条至第 L217-32 条的适用。恶意阻碍实施法定符合性保证的卖方，将被处以最高
              300,000 欧元的民事罚款，该金额最高可提高至年平均营业额的 10%（法国《消费法典》第 L241-5 条）。
            </p>
            <p>
              根据法国《民法典》第 1641 条至第 1649 条，消费者亦享有法定隐蔽瑕疵保证，期限为自发现瑕疵之日起两年。该保证赋予
              消费者在保留商品时获得减价的权利，或在退还商品的前提下获得全额退款的权利。
            </p>
          </div>
          <p>如需实施保证，请写信至 <Mail />，注明订单号并附上照片。</p>
        </>
      ),
    },
    {
      id: 'propriete', title: '10. 知识产权',
      body: (
        <p>
          购买印刷品仅取得该物品的所有权，而不取得对作品的任何权利。未经 {I.brand} 书面许可，禁止对作品进行任何复制、
          数字化或商业使用。
        </p>
      ),
    },
    {
      id: 'avis', title: '11. 客户评价',
      body: (
        <p>
          收货后，客户可对所购作品发表评价。只有已下单的客户才能提交评价；审核与发布的方式详见
          <Link to="/avis">客户评价</Link>页面。
        </p>
      ),
    },
    {
      id: 'donnees', title: '12. 个人数据',
      body: (
        <p>
          订单所需的数据依照我们的<Link to="/legal/confidentialite">隐私政策</Link>进行处理。
        </p>
      ),
    },
    {
      id: 'reclamations', title: '13. 客户服务、投诉与调解',
      body: (
        <>
          <p>如有任何问题或投诉：<Mail />{I.phone ? <>，{I.phone}</> : null}，<F k="address" />。</p>
          <p>
            书面投诉未获满意答复后，客户可在一年期限内免费向消费调解员提出申请：<F k="mediator.name" />，
            <F k="mediator.address" />，<F k="mediator.website" />（法国《消费法典》第 L611-1 条及以下各条）。
          </p>
        </>
      ),
    },
    {
      id: 'droit', title: '14. 适用法律',
      body: (
        <p>
          本条款受法国法律管辖。如发生争议且未能友好解决，有管辖权的法院依普通法规则确定；消费者可向其在订立合同时或
          损害事实发生时的居住地法院提起诉讼。
        </p>
      ),
    },
  ],
};

// ------------------------------------------------------------------------------------------------ 隐私政策
const TREATMENTS = [
  ['客户账户管理', '履行合同（账户使用条件）', '账户存续期间，之后自最后一次活动起保存 3 年'],
  ['订单、付款、配送、售后服务', '履行合同', '关系存续期间，之后保存 5 年（诉讼时效）；发票及会计凭证：10 年'],
  ['新品与优惠电子邮件', '同意（注册时勾选的复选框），或对于客户而言，就类似作品享有的正当利益（法国《邮政与电子通信法典》（CPCE）第 L34-5 条）', '自最后一次联系起 3 年，或直至退订'],
  ['与客户服务的往来', '正当利益（答复您的请求）', '自最后一次往来起 3 年'],
  ['客户评价', '提交评价时给予的同意', '发布期间，最长 5 年'],
  ['自有匿名访问量统计', '正当利益（访问统计，不使用 Cookie）', '汇总统计数据最长保存 25 个月；绝不记录 IP 地址'],
  ['Google Analytics 统计', '同意（Cookie 横幅）', 'Cookie：最长 13 个月；数据：最长 14 个月'],
  ['Meta 广告（像素）', '同意（Cookie 横幅，“广告”选项）', 'Cookie：最长 13 个月'],
  ['网站安全与防欺诈', '正当利益', '必要期间，封禁措施最长 3 年'],
];

const confidentialite = {
  slug: 'confidentialite',
  title: '隐私政策',
  intro: `本政策依据《通用数据保护条例》（GDPR，法文简称 RGPD）及法国《信息与自由法》，说明 ${I.brand} 收集哪些数据、收集目的、保存期限以及您如何行使您的权利。`,
  sections: [
    {
      id: 'responsable', title: '数据控制者',
      body: <p><F k="ownerName" />，{I.brand} 的经营者，<F k="address" />。有关您数据的任何问题，请联系：<Mail />。</p>,
    },
    {
      id: 'donnees', title: '收集的数据',
      body: (
        <ul>
          <li><strong>身份与联系信息</strong>：姓、名、电子邮箱地址、电话（仅用于配送）。</li>
          <li><strong>地址</strong>：收货地址和账单地址。</li>
          <li><strong>订单</strong>：作品、选项、金额、制作与配送状态。</li>
          <li><strong>付款</strong>：由 Stripe 处理；{I.brand} 仅收到付款确认，绝不会收到银行卡号。</li>
          <li><strong>账户</strong>：登录凭证（加密密码）或通过 Google 登录、电子邮件偏好设置。</li>
          <li><strong>评价</strong>以及发送给客户服务的消息。</li>
          <li><strong>浏览</strong>：以匿名方式记录浏览的页面、访问来源及国家；仅在您同意的情况下使用 Google Analytics。</li>
        </ul>
      ),
    },
    {
      id: 'finalites', title: '处理目的、法律依据与保存期限',
      body: (
        <div className="legal__tablewrap">
          <table className="legal__table">
            <thead><tr><th scope="col">处理目的</th><th scope="col">法律依据</th><th scope="col">保存期限</th></tr></thead>
            <tbody>
              {TREATMENTS.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>)}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: 'destinataires', title: '数据接收方',
      body: (
        <>
          <p>我们绝不出售您的数据。您的数据仅传送给必要的服务提供商：</p>
          <ul>
            <li><strong>Stripe</strong>（付款）；</li>
            <li>位于欧盟境内的<strong>我们的制作工坊</strong>及其<strong>承运人</strong>：姓名、收货地址和电话；</li>
            <li>网站<strong>托管服务商</strong>（<F k="host.name" />）以及我们的电子邮件服务提供商；</li>
            <li><strong>Google</strong>：如您使用 Google 账户登录或接受 Google Analytics。</li>
            <li><strong>Microsoft</strong>：如您接受 Microsoft Clarity（页面浏览轨迹；您的个人数据会被遮蔽）。</li>
            <li><strong>Meta</strong>（Facebook、Instagram）：如您接受广告，我们会发送浏览的页面、查看的作品、加入购物车和购买（作品标识、金额、订单号），不含姓名、电子邮件、电话或地址。</li>
            <li><strong>Telegram</strong>：团队内部即时通讯工具，我们通过它接收订单、评价和账户提醒（姓名、电子邮箱、国家、订单内容），以便迅速答复您并处理您的订单。</li>
            <li><strong>IGN（Géoplateforme）</strong>和<strong>Geoapify</strong>：您输入地址时，我们的服务器会将您输入的文字和所选国家发送给它们，以便为您推荐地址（法国使用 IGN，其他国家使用 Geoapify）。不会发送任何其他信息：既不包括您的姓名，也不包括您的电子邮件。</li>
          </ul>
          <p>
            部分服务提供商（Stripe、Google）可能在欧盟境外处理数据，特别是在美国。此类传输受欧盟—美国数据隐私框架或
            欧盟委员会标准合同条款的约束。
          </p>
        </>
      ),
    },
    {
      id: 'offres', title: '新品与优惠电子邮件',
      body: (
        <p>
          每封优惠电子邮件均包含一键退订链接。您也可以随时在您的客户空间（“偏好设置”）中或写信给我们更改此选择。与您的
          订单相关的电子邮件（确认、发货、跟踪）仍会继续发送，因为它们是履行合同所必需的。
        </p>
      ),
    },
    {
      id: 'droits', title: '您的权利',
      body: (
        <>
          <p>
            您享有对您的数据的访问权、更正权、删除权、限制处理权、反对权和可携带权，以及随时撤回同意的权利和就您身故后
            数据的处置作出指示的权利。请写信至 <Mail />；我们将在一个月内答复。如有合理疑问，我们可能要求提供身份证明。
          </p>
          <p>
            如您认为您的权利未得到尊重，可向法国国家信息与自由委员会（CNIL）提出投诉
            （<a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">www.cnil.fr</a>）。您还可以免费登记
            加入法国电话推销拒接名单 Bloctel。
          </p>
        </>
      ),
    },
    {
      id: 'securite', title: '安全',
      body: (
        <p>
          与本网站的通信均经过加密（HTTPS），密码以加密形式存储，数据访问权限仅限于确有需要的人员。付款完全由 Stripe 处理。
        </p>
      ),
    },
    {
      id: 'mineurs', title: '未成年人',
      body: <p>本网站面向成年人。未成年人在下单或创建账户之前，必须征得其父母的同意。</p>,
    },
    {
      id: 'cookies', title: 'Cookie',
      body: <p>Cookie 及浏览器存储的使用详见我们的<Link to="/legal/cookies">Cookie 政策</Link>。</p>,
    },
  ],
};

// ------------------------------------------------------------------------------------------------ Cookie 政策
const STORAGE = [
  ['购物车', '在两次访问之间保留您购物车中的作品', '浏览器本地存储', '直至下单或清空购物车', '必要'],
  ['登录会话', '保持您的账户登录状态', '会话存储及登录服务的 Cookie', '会话结束，或登录时选择的期限', '必要'],
  ['表单安全', '保护登录表单免受欺诈性提交', 'Cookie', '会话结束', '必要'],
  ['Cookie 选择', '记住您对 Google Analytics 的选择', '浏览器本地存储', '6 个月', '必要'],
  ['显示偏好', '展览的声音、收藏的作品', '浏览器本地存储', '直至被删除', '必要'],
  ['自有访问量统计', '以匿名方式统计访问次数、浏览页面、来源和国家', '不使用 Cookie', '汇总统计数据：25 个月', '免于征得同意'],
  ['Google Analytics (_ga, _ga_…)', '详细的访问统计', 'Cookie', '最长 13 个月', '经您同意'],
  ['Microsoft Clarity（_clck、_clsk…）', '页面浏览轨迹（点击、滚动），用于改进网站', 'Cookie', '最长 13 个月', '经您同意'],
  ['Meta Pixel（_fbp、_fbc）', '衡量我们在 Facebook 和 Instagram 上的广告效果', 'Cookie', '最长 13 个月', '经您同意'],
];

const cookies = {
  slug: 'cookies',
  title: 'Cookie 政策',
  intro: 'Cookie 是网站存放在您浏览器中的小文件。我们尽可能少地使用 Cookie：凡非网站运行所必需的功能，仅在您同意后才会启用。',
  sections: [
    {
      id: 'liste', title: '所使用的 Cookie 与存储',
      body: (
        <div className="legal__tablewrap">
          <table className="legal__table">
            <thead><tr><th scope="col">名称</th><th scope="col">作用</th><th scope="col">类型</th><th scope="col">期限</th><th scope="col">同意</th></tr></thead>
            <tbody>
              {STORAGE.map(([a, b, c, d, e]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td><td>{d}</td><td>{e}</td></tr>)}
            </tbody>
          </table>
        </div>
      ),
    },
    {
      id: 'mesure', title: '不使用 Cookie 的访问量统计',
      body: (
        <p>
          为了解网站的访问情况，我们使用一款自有工具，该工具不存放任何 Cookie，也绝不记录您的 IP 地址：仅推断出国家，随后即
          丢弃该地址。一个每日更新的匿名标识符用于统计访问次数，但无法跨日追踪您。根据 CNIL（法国国家信息与自由委员会）的
          建议，此项统计无需征得您的同意。
        </p>
      ),
    },
    {
      id: 'google', title: 'Google Analytics',
      body: (
        <p>
          如您同意，Google Analytics 将存放 Cookie 以生成更详细的统计数据（浏览的页面、访问来源）。IP 地址经过匿名化处理。
          未经您同意，Google Analytics 绝不会被加载。您的选择将保存六个月，之后会再次征询您的意见。
        </p>
      ),
    },
    {
      id: 'clarity', title: 'Microsoft Clarity',
      body: (
        <p>
          如您同意，Microsoft Clarity 会匿名记录您在页面上的浏览轨迹（点击、滚动），帮助我们让网站更易用。输入框和个人页面（账户、订单、物流跟踪）均被遮蔽：您在其中输入或看到的任何内容都不会被记录。未经您同意，Clarity 绝不会加载。
        </p>
      ),
    },
    {
      id: 'meta', title: 'Meta Pixel（广告）',
      body: (
        <p>
          如您勾选“广告（Meta）”，我们会加载 Meta（Facebook、Instagram）像素，用于衡量广告效果，并可向您展示 MimiArte 的作品。它会设置 _fbp 和 _fbc 两个 Cookie，最长保存 13 个月。我们绝不会向其发送您的姓名、电子邮件、电话或地址：仅发送浏览的页面、查看的作品、加入购物车和购买（作品标识、金额、订单号）。未经您同意，像素绝不会加载；您可随时通过“管理 Cookie”撤回同意。
        </p>
      ),
    },
    {
      id: 'tiers', title: '第三方服务',
      body: (
        <p>
          Google 登录和 Stripe 付款页面由这些公司在其自有网站上提供：它们在其网站上适用各自的 Cookie 政策。
        </p>
      ),
    },
    {
      id: 'choix', title: '更改您的选择',
      body: (
        <>
          <p>您可以随时接受或拒绝 Google Analytics：</p>
          <p><button type="button" className="btn btn--gold legal__cookies-btn" onClick={openCookieSettings}>管理 Cookie</button></p>
          <p>
            您也可以在浏览器设置中删除本网站的 Cookie 和存储数据；届时您的购物车和登录状态将被清除。
          </p>
        </>
      ),
    },
  ],
};

export const LEGAL_DOCUMENTS = [mentions, cgv, confidentialite, cookies];
export const findLegalDocument = (slug) => LEGAL_DOCUMENTS.find((d) => d.slug === slug) ?? null;
