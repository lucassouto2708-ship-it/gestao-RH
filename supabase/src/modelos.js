// Modelos iniciais. Depois da primeira execução, edite pela tela "Modelos de contrato".
const employer = `**EMPREGADOR:** {{empresa_razao}}, CNPJ {{empresa_cnpj}}, com sede em {{empresa_endereco}}, neste ato representado por {{empresa_representante}}, CPF {{empresa_representante_cpf}}.

**EMPREGADO(A):** {{nome}}, {{nacionalidade}}, estado civil {{estado_civil}}, nascimento em {{nascimento}}, RG {{rg}} {{rg_orgao}}, CPF {{cpf}}, residente em {{endereco_completo}}.

As partes firmam o presente contrato individual de trabalho, regido pela Consolidação das Leis do Trabalho (CLT) e pelas cláusulas seguintes.`;
const common = n => `## ${n}. Remuneração
O salário mensal é de {{salario}} ({{salario_extenso}}), pago até o quinto dia útil do mês seguinte ao trabalhado, com os descontos previstos em lei.

## ${n + 1}. Jornada e local
A jornada será: {{jornada}}. O trabalho será prestado em: {{local_trabalho}}.

## ${n + 2}. Deveres e confidencialidade
O(A) EMPREGADO(A) cumprirá as normas internas do EMPREGADOR e manterá sigilo sobre as informações a que tiver acesso em razão do trabalho, inclusive após o término do contrato.

## ${n + 3}. Descontos por dano
Em caso de dano causado pelo(a) EMPREGADO(A), fica autorizado o desconto do valor correspondente, nos termos do art. 462, § 1º, da CLT.

## ${n + 4}. Proteção de dados
O EMPREGADOR tratará os dados pessoais do(a) EMPREGADO(A) para executar este contrato e cumprir obrigações legais, conforme a Lei nº 13.709/2018 (LGPD).`;
export const DEFAULT_TEMPLATES = [
  { name: 'CLT com experiência', contract_type: 'CLT', body: `# Contrato individual de trabalho a título de experiência

${employer}

## 1. Função
O(A) EMPREGADO(A) exercerá a função de {{cargo}}, no departamento {{departamento}}.

## 2. Prazo de experiência
O contrato vigora por {{dias_experiencia}} dias, de {{data_inicio}} a {{fim_experiencia}}. Pode ser prorrogado uma única vez, desde que o total não ultrapasse 90 dias (arts. 445, parágrafo único, e 451 da CLT). Continuando a prestação de serviços após o prazo, o contrato passa a vigorar por prazo indeterminado.

${common(3)}

## 8. Rescisão antecipada
Aplica-se à rescisão antes do prazo o direito recíproco previsto no art. 481 da CLT.

{{empresa_cidade}}, {{data_hoje}}.` },
  { name: 'CLT por prazo indeterminado', contract_type: 'CLT', body: `# Contrato individual de trabalho por prazo indeterminado

${employer}

## 1. Função
O(A) EMPREGADO(A) exercerá a função de {{cargo}}, no departamento {{departamento}}.

## 2. Vigência
O contrato tem início em {{data_inicio}} e vigora por prazo indeterminado.

${common(3)}

{{empresa_cidade}}, {{data_hoje}}.` },
  { name: 'Prestação de serviços (PJ)', contract_type: 'PJ', body: `# Contrato de prestação de serviços

**CONTRATANTE:** {{empresa_razao}}, CNPJ {{empresa_cnpj}}, com sede em {{empresa_endereco}}, neste ato representada por {{empresa_representante}}, CPF {{empresa_representante_cpf}}.

**CONTRATADA:** {{razao_social}}, CNPJ {{cnpj}}, neste ato representada por {{nome}}, CPF {{cpf}}, residente em {{endereco_completo}}.

## 1. Objeto
A CONTRATADA prestará serviços de {{cargo}}, com autonomia técnica e organizacional, sem subordinação, exclusividade ou vínculo empregatício.

## 2. Vigência
O contrato tem início em {{data_inicio}}, por prazo indeterminado, e pode ser encerrado por qualquer das partes com aviso por escrito de 30 dias.

## 3. Preço
Pelos serviços, a CONTRATANTE pagará {{salario}} ({{salario_extenso}}) por mês, mediante emissão de nota fiscal.

## 4. Tributos
Cada parte responde pelos tributos que a lei lhe atribui.

## 5. Confidencialidade e proteção de dados
A CONTRATADA manterá sigilo sobre as informações a que tiver acesso e tratará dados pessoais conforme a Lei nº 13.709/2018 (LGPD).

## 6. Foro
Fica eleito o foro de {{empresa_cidade}} para resolver questões deste contrato.

{{empresa_cidade}}, {{data_hoje}}.` },
];
