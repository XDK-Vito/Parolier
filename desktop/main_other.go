//go:build !windows

// Mode développement (Linux, macOS) : lance seulement le serveur et affiche son
// adresse, à ouvrir dans un navigateur. Les données vont dans ./parolier-data.
package main

import (
	"fmt"
	"os"
)

func main() {
	// Pour les tests : source de mise à jour supplémentaire (ex. serveur local).
	if extra := os.Getenv("PAROLIER_UPDATE_PREFIX"); extra != "" {
		updatePrefixes = append(updatePrefixes, extra)
	}
	dir := "parolier-data"
	if len(os.Args) > 1 {
		dir = os.Args[1]
	}
	addr, err := start(&store{dir: dir})
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	fmt.Println("http://" + addr + "/index.html")
	select {}
}
