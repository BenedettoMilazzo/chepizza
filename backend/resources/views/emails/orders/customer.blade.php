<!DOCTYPE html>
<html lang="it">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Ordine {{ $order->number }}</title>
</head>
<body style="margin:0;padding:0;background:#f7f0e6;font-family:Arial,Helvetica,sans-serif;color:#111;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f0e6;padding:24px 12px;">
    <tr>
        <td align="center">
            <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;max-width:600px;width:100%;">
                <tr>
                    <td style="background:#E30613;color:#fff;padding:20px 24px;">
                        <div style="font-size:20px;font-weight:bold;">{{ $restaurant['name'] ?? 'Che Pizza!' }}</div>
                        <div style="font-size:13px;opacity:.9;margin-top:4px;">Ordine ricevuto</div>
                    </td>
                </tr>
                <tr>
                    <td style="padding:24px;">
                        <p style="margin:0 0 12px;font-size:15px;">Ciao <strong>{{ $customer_name }}</strong>,</p>
                        <p style="margin:0 0 16px;font-size:14px;line-height:1.5;">
                            abbiamo ricevuto il tuo ordine <strong>{{ $order->number }}</strong>.
                            In allegato trovi la fattura pro-forma in PDF.
                        </p>
                        <table role="presentation" width="100%" style="font-size:13px;margin-bottom:16px;">
                            <tr><td style="padding:4px 0;"><strong>Tipo</strong></td><td>{{ $fulfillment_label }}</td></tr>
                            <tr><td style="padding:4px 0;"><strong>Pagamento</strong></td><td>{{ $payment_label }}</td></tr>
                            <tr><td style="padding:4px 0;"><strong>Totale</strong></td><td style="color:#E30613;font-weight:bold;">{{ number_format((float)$order->total, 2, ',', '.') }} €</td></tr>
                            @if($order->scheduled_for)
                                <tr><td style="padding:4px 0;"><strong>Orario</strong></td><td>{{ $order->scheduled_for->timezone(config('app.timezone', 'Europe/Rome'))->format('d/m/Y H:i') }}</td></tr>
                            @endif
                            @if($delivery_address)
                                <tr><td style="padding:4px 0;vertical-align:top;"><strong>Consegna</strong></td><td>{{ $delivery_address }}</td></tr>
                            @endif
                        </table>

                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;">
                            <tr style="background:#f7f0e6;">
                                <th align="left" style="padding:8px;border-bottom:1px solid #e8c49a;">Articolo</th>
                                <th align="right" style="padding:8px;border-bottom:1px solid #e8c49a;">Totale</th>
                            </tr>
                            @foreach($order->items as $item)
                                <tr>
                                    <td style="padding:8px;border-bottom:1px solid #eee;">{{ $item->product_name }} × {{ $item->quantity }}</td>
                                    <td align="right" style="padding:8px;border-bottom:1px solid #eee;">{{ number_format((float)$item->line_total, 2, ',', '.') }} €</td>
                                </tr>
                            @endforeach
                        </table>

                        <p style="margin:20px 0 0;font-size:13px;color:#555;line-height:1.5;">
                            Grazie per aver scelto {{ $restaurant['name'] ?? 'Che Pizza!' }}!
                            @if(!empty($restaurant['phone']))
                                Per assistenza: {{ $restaurant['phone'] }}.
                            @endif
                        </p>
                    </td>
                </tr>
            </table>
        </td>
    </tr>
</table>
</body>
</html>
