<?php

namespace App\Enums;

enum UserRole: string
{
    case User = 'user';
    case Editor = 'editor';
    case Rider = 'rider';
    case Pizzaiolo = 'pizzaiolo';
    case Admin = 'admin';

    /** @deprecated Use Editor — kept for reading legacy DB values during migration */
    case Staff = 'staff';

    /** @deprecated Use User — legacy value before rename customer→user */
    case Customer = 'customer';

    public function isPanelRole(): bool
    {
        return in_array($this, [
            self::Admin,
            self::Editor,
            self::Rider,
            self::Pizzaiolo,
            self::Staff,
        ], true);
    }

    public function isStoreCustomer(): bool
    {
        return $this === self::User || $this === self::Customer;
    }

    public function label(): string
    {
        return match ($this) {
            self::Admin => 'Admin',
            self::Editor, self::Staff => 'Editor',
            self::Rider => 'Rider',
            self::Pizzaiolo => 'Pizzaiolo',
            self::User, self::Customer => 'User',
        };
    }

    /** Roles that can access /admin */
    public static function panelValues(): array
    {
        return [
            self::Admin->value,
            self::Editor->value,
            self::Rider->value,
            self::Pizzaiolo->value,
            self::Staff->value,
        ];
    }

    public static function storeCustomerValues(): array
    {
        return [self::User->value, self::Customer->value];
    }
}
