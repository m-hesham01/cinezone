// Command caddy is the standard Caddy server. We build it ourselves because the official image can
// lag behind security fixes in Go and its libraries.
package main

import (
	caddycmd "github.com/caddyserver/caddy/v2/cmd"
	_ "github.com/caddyserver/caddy/v2/modules/standard"
)

func main() {
	caddycmd.Main()
}
