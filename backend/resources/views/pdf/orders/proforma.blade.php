<!DOCTYPE html>
<html lang="it">
<head>
    <meta charset="utf-8">
    <title>Fattura pro-forma {{ $order->number }}</title>
    <style>
        * { box-sizing: border-box; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #111; margin: 0; padding: 24px; }
        h1 { font-size: 18px; margin: 0 0 4px; color: #E30613; }
        h2 { font-size: 13px; margin: 18px 0 8px; border-bottom: 1px solid #ddd; padding-bottom: 4px; }
        .muted { color: #666; }
        .row { width: 100%; }
        .col { display: inline-block; vertical-align: top; }
        .col-6 { width: 49%; }
        table.items { width: 100%; border-collapse: collapse; margin-top: 8px; }
        table.items th, table.items td { border: 1px solid #ddd; padding: 6px 8px; text-align: left; }
        table.items th { background: #f7f0e6; font-size: 10px; text-transform: uppercase; }
        table.items td.num, table.items th.num { text-align: right; white-space: nowrap; }
        .totals { width: 280px; margin-left: auto; margin-top: 12px; }
        .totals td { padding: 4px 0; }
        .totals .grand { font-size: 14px; font-weight: bold; color: #E30613; }
        .badge { display: inline-block; background: #E30613; color: #fff; padding: 2px 8px; font-size: 10px; border-radius: 3px; }
        .footer { margin-top: 28px; font-size: 9px; color: #888; border-top: 1px solid #eee; padding-top: 8px; }
        .opt { font-size: 10px; color: #555; }
    </style>
</head>
<body>
    <div class="row">
        <div class="col col-6">
            <h1>{{ $restaurant['name'] ?? 'Che Pizza!' }}</h1>
            @if(!empty($restaurant_address))
                <div class="muted">{{ $restaurant_address }}</div>
            @endif
            @if(!empty($restaurant['phone']))
                <div class="muted">Tel. {{ $restaurant['phone'] }}</div>
            @endif
            @if(!empty($restaurant['email']))
                <div class="muted">{{ $restaurant['email'] }}</div>
            @endif
            @if(!empty($restaurant['vat_number']))
                <div class="muted">P.IVA {{ $restaurant['vat_number'] }}</div>
            @endif
            @if(!empty($restaurant['legal_name']))
                <div class="muted">{{ $restaurant['legal_name'] }}</div>
            @endif
        </div>
        <div class="col col-6" style="text-align: right;">
            <div class="badge">FATTURA PRO-FORMA</div>
            <div style="margin-top: 8px;"><strong>Ordine {{ $order->number }}</strong></div>
            <div class="muted">Emessa il {{ $issued_at->format('d/m/Y H:i') }}</div>
            @if($order->created_at)
                <div class="muted">Ordine del {{ $order->created_at->timezone(config('app.timezone', 'Europe/Rome'))->format('d/m/Y H:i') }}</div>
            @endif
        </div>
    </div>

    <h2>Cliente</h2>
    <div><strong>{{ $customer_name }}</strong></div>
    @if($customer_email)<div class="muted">{{ $customer_email }}</div>@endif
    @if($customer_phone)<div class="muted">Tel. {{ $customer_phone }}</div>@endif

    <h2>Dettagli ordine</h2>
    <div><strong>Tipo:</strong> {{ $fulfillment_label }}</div>
    <div><strong>Pagamento:</strong> {{ $payment_label }}</div>
    @if($order->scheduled_for)
        <div><strong>Orario richiesto:</strong> {{ $order->scheduled_for->timezone(config('app.timezone', 'Europe/Rome'))->format('d/m/Y H:i') }}</div>
    @endif
    @if($fulfillment_label === 'Consegna a domicilio' && $delivery_address)
        <div><strong>Indirizzo consegna:</strong> {{ $delivery_address }}</div>
    @endif
    @if($order->customer_notes)
        <div><strong>Note cliente:</strong> {{ $order->customer_notes }}</div>
    @endif

    <h2>Articoli</h2>
    <table class="items">
        <thead>
            <tr>
                <th>Prodotto</th>
                <th class="num">Qtà</th>
                <th class="num">Prezzo</th>
                <th class="num">Totale</th>
            </tr>
        </thead>
        <tbody>
            @foreach($order->items as $item)
                <tr>
                    <td>
                        {{ $item->product_name }}
                        @php $opts = is_array($item->options_snapshot) ? $item->options_snapshot : []; @endphp
                        @if(count($opts))
                            <div class="opt">
                                @foreach($opts as $opt)
                                    @if(is_array($opt))
                                        · {{ $opt['name'] ?? $opt['label'] ?? '' }}
                                        @if(isset($opt['price']) && (float)$opt['price'] != 0)
                                            ({{ number_format((float)$opt['price'], 2, ',', '.') }} €)
                                        @endif
                                    @else
                                        · {{ $opt }}
                                    @endif
                                @endforeach
                            </div>
                        @endif
                        @if($item->notes)
                            <div class="opt">Note: {{ $item->notes }}</div>
                        @endif
                    </td>
                    <td class="num">{{ $item->quantity }}</td>
                    <td class="num">{{ number_format((float)$item->unit_price, 2, ',', '.') }} €</td>
                    <td class="num">{{ number_format((float)$item->line_total, 2, ',', '.') }} €</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <table class="totals">
        <tr>
            <td>Subtotale</td>
            <td style="text-align:right;">{{ number_format((float)$order->subtotal, 2, ',', '.') }} €</td>
        </tr>
        @if((float)$order->discount_amount > 0)
            <tr>
                <td>Sconto{{ $order->coupon_code ? ' ('.$order->coupon_code.')' : '' }}</td>
                <td style="text-align:right;">−{{ number_format((float)$order->discount_amount, 2, ',', '.') }} €</td>
            </tr>
        @endif
        @if((float)$order->delivery_fee > 0)
            <tr>
                <td>Consegna</td>
                <td style="text-align:right;">{{ number_format((float)$order->delivery_fee, 2, ',', '.') }} €</td>
            </tr>
        @endif
        <tr class="grand">
            <td>Totale</td>
            <td style="text-align:right;">{{ number_format((float)$order->total, 2, ',', '.') }} €</td>
        </tr>
    </table>

    <div class="footer">
        Documento pro-forma non fiscale. Non costituisce fattura ai sensi della normativa IVA.
        Valuta {{ $order->currency ?: 'EUR' }}.
    </div>
</body>
</html>
