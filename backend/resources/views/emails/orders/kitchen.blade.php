<!DOCTYPE html>
<html lang="it">
<head>
    <meta charset="utf-8">
    <title>Comanda {{ $order->number }}</title>
</head>
<body style="margin:0;padding:0;background:#fff;font-family:Arial,Helvetica,sans-serif;color:#111;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:20px 12px;">
    <tr>
        <td align="center">
            <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;border:2px solid #111;">
                <tr>
                    <td style="background:#E30613;color:#fff;padding:14px 18px;font-size:18px;font-weight:bold;">
                        COMANDA {{ $order->number }} — {{ $fulfillment_label }}
                    </td>
                </tr>
                <tr>
                    <td style="padding:18px;font-size:14px;">
                        <p style="margin:0 0 10px;"><strong>{{ $customer_name }}</strong>@if($customer_phone) · {{ $customer_phone }}@endif</p>
                        @if($order->scheduled_for)
                            <p style="margin:0 0 10px;"><strong>Orario:</strong> {{ $order->scheduled_for->timezone(config('app.timezone', 'Europe/Rome'))->format('d/m/Y H:i') }}</p>
                        @endif
                        @if($order->table_number)
                            <p style="margin:0 0 10px;"><strong>Tavolo:</strong> {{ $order->table_number }}</p>
                        @endif
                        @if($delivery_address)
                            <p style="margin:0 0 10px;"><strong>Consegna:</strong> {{ $delivery_address }}</p>
                        @endif
                        <ol style="margin:12px 0;padding-left:22px;">
                            @foreach($order->items as $item)
                                <li style="margin-bottom:8px;">
                                    <strong>{{ $item->quantity }}× {{ $item->product_name }}</strong>
                                    @php $opts = is_array($item->options_snapshot) ? $item->options_snapshot : []; @endphp
                                    @if(count($opts))
                                        <div style="font-size:12px;color:#444;">
                                            @foreach($opts as $opt)
                                                @if(is_array($opt))
                                                    + {{ $opt['name'] ?? $opt['label'] ?? '' }}
                                                @else
                                                    + {{ $opt }}
                                                @endif
                                            @endforeach
                                        </div>
                                    @endif
                                    @if($item->notes)
                                        <div style="font-size:12px;"><em>{{ $item->notes }}</em></div>
                                    @endif
                                </li>
                            @endforeach
                        </ol>
                        @if($order->customer_notes)
                            <p style="margin:12px 0 0;padding:10px;border:1px dashed #111;"><strong>Note:</strong> {{ $order->customer_notes }}</p>
                        @endif
                        <p style="margin:16px 0 0;font-size:12px;color:#555;">PDF comanda in allegato.</p>
                    </td>
                </tr>
            </table>
        </td>
    </tr>
</table>
</body>
</html>
