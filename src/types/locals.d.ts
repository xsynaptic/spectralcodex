// A page can't pass props to an image inside MDX, so the title travels here
export {};

declare global {
	namespace App {
		interface Locals {
			imageTitleOverride?: string | undefined;
		}
	}
}
