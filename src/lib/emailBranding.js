/**
 * buildEmailHtml — Template email Interlag Construction
 * Style épuré, logo noir sur fond blanc, coordonnées, footer simple
 */
export function buildEmailHtml(content = '') {
  const isHtml = /<[a-z][\s\S]*>/i.test(content);
  const bodyContent = isHtml ? content : content.replace(/\n/g, '<br>');
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Interlag Construction</title>
</head>
<body style="margin:0;padding:0;background-color:#f5f5f5;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">

  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f5f5f5;padding:24px 0;">
    <tr>
      <td align="center">
        <table width="620" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border:1px solid #e0e0e0;border-radius:4px;overflow:hidden;">

          <!-- En-tête -->
          <tr>
            <td style="padding:16px 28px 16px 28px;border-bottom:1px solid #e0e0e0;">
              <img src="https://media.base44.com/images/public/69e5e12dfa74f3c6b8c1ecc2/dc7652360_2L-INTERLAG.png"
                   alt="Construction Interlag"
                   width="280" height="70"
                   style="display:block;width:280px;height:70px;object-fit:contain;border:0;" />
            </td>
          </tr>

          <!-- Corps du message -->
          <tr>
            <td style="padding:28px 28px 24px 28px;font-size:13px;color:#333333;line-height:1.7;">
              ${bodyContent}
            </td>
          </tr>

          <!-- Pied de page -->
          <tr>
            <td style="border-top:1px solid #e0e0e0;padding:14px 28px;font-size:10px;color:#999;text-align:center;">
              &copy; ${year} Construction Interlag &nbsp;|&nbsp; Ce message et ses pièces jointes sont confidentiels.
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>

</body>
</html>`;
}