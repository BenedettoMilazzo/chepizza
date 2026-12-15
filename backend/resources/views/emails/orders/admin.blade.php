<!DOCTYPE html>
<html lang="it">
<head>
    <meta charset="utf-8">
    <title>Nuovo ordine {{ $order->number }}</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:Arial,Helvetica,sans-serif;color:#111;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;">
    <tr>
        <td align="center">
            <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:8px;max-width:600px;width:100%;">
                <tr>
                    <td style="background:#111;color:#fff;padding:16px 24px;font-size:18px;font-weight:bold;">
                        Nuovo ordine {{ $order->number }}
                    </td>
                </tr>
                <tr>
                    <td style="padding:24px;font-size:14px;line-height:1.5;">
                        <p style="margin:0 0 12px;">È arrivato un nuovo ordine sul sito.</p>
                        <ul style="padding-left:18px;margin:0 0 16px;">
                            <li><strong>Cliente:</strong> {{ $customer_name }}</li>
                            @if($customer_email)<li><strong>Email:</strong> {{ $customer_email }}</li>@endif
                            @if($customer_phone)<li><strong>Telefono:</strong> {{ $customer_phone }}</li>@endif
                            <li><strong>Tipo:</strong> {{ $fulfillment_label }}</li>
                            <li><strong>Pagamento:</strong> {{ $payment_label }}</li>
                            <li><strong>Totale:</strong> {{ number_format((float)$order->total, 2, ',', '.') }} €</li>
                            @if($delivery_address)<li><strong>Indirizzo:</strong> {{ $delivery_address }}</li>@endif
                            @if($order->customer_notes)<li><strong>Note:</strong> {{ $order->customer_notes }}</li>@endif
                        </ul>
                        <p style="margin:0;color:#555;font-size:13px;">In allegato la fattura pro-forma PDF.</p>
                    </td>
                </tr>
            </table>
        </td>
    </tr>
</table>
</body>
</html>
