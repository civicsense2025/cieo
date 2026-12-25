export type StyleLease = {
    write(property: string, value: string): boolean;
    restore(property: string): void;
    release(property: string): void;
    restoreAll(): void;
};
export declare function styleLease(el: Element): StyleLease;
