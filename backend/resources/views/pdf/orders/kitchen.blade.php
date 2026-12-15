<!DOCTYPE html>
<html lang="it">
<head>
    <meta charset="utf-8">
    <title>Comanda {{ $order->number }}</title>
    <style>
        * { box-sizing: border-box; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 13px; color: #111; margin: 0; padding: 20px; }
        h1 { font-size: 22px; margin: 0 0 6px; }
        .meta { font-size: 12px; margin-bottom: 14px; }
        .meta strong { display: inline-block; min-width: 110px; }
        .type {
            display: inline-block;
            background: #111;
            color: #fff;
            padding: 4px 10px;
            font-size: 12px;
            font-weight: bold;
            margin-bottom: 12px;
            text-transform: uppercase;
        }
        .type.delivery { background: #E30613; }
        .type.pickup { background: #2E7D32; }
        table.items { width: 100%; border-collapse: collapse; }
        table.items th, table.items td { border-bottom: 2px solid #111; padding: 10px 4px; text-align: left; vertical-align: top; }
        table.items th { font-size: 11px; text-transform: uppercase; }
        .qty { font-size: 20px; font-weight: bold; width: 48px; }
        .name { font-size: 16px; font-weight: bold; }
        .opt { font-size: 12px; margin-top: 4px; }
        .notes { margin-top: 16px; padding: 10px; border: 2px dashed #111; font-size: 13px; }
        .footer { margin-top: 24px; font-size: 11px; color: #555; }
    </style>
</head>
<body>
    <h1>COMANDA {{ $order->number }}</h1>
    @php
        $isDelivery = ($order->fulfillment_method?->value ?? '') === 'delivery';
    @endphp
    <div class="type {{ $isDelivery ? 'delivery' : 'pickup' }}">
        {{ $fulfillment_label }}
    </div>

    <div class="meta">
        <div><strong>Cliente</strong> {{ $customer_name }}</div>
        @if($customer_phone)<div><strong>Telefono</strong> {{ $customer_phone }}</div>@endif
        @if($order->scheduled_for)
            <div><strong>Orario</strong> {{ $order->scheduled_for->timezone(config('app.timezone', 'Europe/Rome'))->format('d/m/Y H:i') }}</div>
        @else
            <div><strong>Orario</strong> il prima possibile</div>
        @endif
        @if($isDelivery && $delivery_address)
            <div><strong>Consegna</strong> {{ $delivery_address }}</div>
        @endif
        <div><strong>Pagamento</strong> {{ $payment_label }}</div>
        @if($order->table_number)
            <div><strong>Tavolo</strong> {{ $order->table_number }}</div>
        @endif
        <div><strong>Ricevuto</strong> {{ optional($order->created_at)->timezone(config('app.timezone', 'Europe/Rome'))->format('d/m/Y H:i') }}</div>
    </div>

    <table class="items">
        <thead>
            <tr>
                <th class="qty">Qtà</th>
                <th>Articolo</th>
            </tr>
        </thead>
        <tbody>
            @foreach($order->items as $item)
                <tr>
                    <td class="qty">{{ $item->quantity }}×</td>
                    <td>
                        <div class="name">{{ $item->product_name }}</div>
                        @php $opts = is_array($item->options_snapshot) ? $item->options_snapshot : []; @endphp
                        @if(count($opts))
                            <div class="opt">
                                @foreach($opts as $opt)
                                    @if(is_array($opt))
                                        + {{ $opt['name'] ?? $opt['label'] ?? '' }}
                                    @else
                                        + {{ $opt }}
                                    @endif
                                    @if(!$loop->last) · @endif
                                @endforeach
                            </div>
                        @endif
                        @if($item->notes)
                            <div class="opt"><em>※ {{ $item->notes }}</em></div>
                        @endif
                    </td>
                </tr>
            @endforeach
        </tbody>
    </table>

    @if($order->customer_notes)
        <div class="notes">
            <strong>NOTE ORDINE</strong><br>
            {{ $order->customer_notes }}
        </div>
    @endif

    <div class="footer">
        Totale ordine: {{ number_format((float)$order->total, 2, ',', '.') }} € — documento interno cucina
    </div>
</body>
</html>
